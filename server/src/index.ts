import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { requireAdmin, signSession } from "./auth.js";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { PiApiError, verifyAccessToken } from "./pi.js";
import * as quotes from "./quotes.js";
import * as admin from "./admin.js";
import { devRouter } from "./dev.js";
import { notificationsRouter } from "./notifications.js";
import { paymentsRouter } from "./payments.js";
import { documentsRouter } from "./documents.js";
import { maybeNotifyTestnet, testnetAdminRouter, testnetRouter } from "./testnet.js";
import { ordersAdminRouter, ordersClientRouter } from "./orders.js";
import { requireUser } from "./auth.js";

const app = express();
app.set("trust proxy", 1);
// En-têtes stricts (CSP) seulement si STRICT_HEADERS=1 : par défaut ils sont désactivés, car une CSP
// trop stricte peut empêcher le SDK Pi de fonctionner dans Pi Browser (voir README, « Dépannage connexion Pi »).
if (config.STRICT_HEADERS === "1") {
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          "script-src": ["'self'", "https://sdk.minepi.com"],
          "img-src": ["'self'", "data:", "https:"],
          "connect-src": ["'self'", "https://api.minepi.com"],
          "frame-src": ["'self'", "https://*.minepi.com", "https://*.pinet.com"],
          "frame-ancestors": ["'self'", "https://*.minepi.com", "https://*.pinet.com"],
        },
      },
      frameguard: false,
    }),
  );
}
app.use(cors({ origin: config.CLIENT_ORIGIN }));
app.use(express.json({ limit: "100kb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 120 }));

// Vérification de domaine Pi (Developer Portal)
app.get("/validation-key.txt", (_req, res) => {
  if (!config.PI_VALIDATION_KEY) return res.status(404).type("text/plain").send("Not found");
  res.type("text/plain").send(config.PI_VALIDATION_KEY);
});

app.get("/health", (_req, res) => res.json({ ok: true }));

// Connexion : le navigateur envoie UNIQUEMENT l'accessToken.
app.post("/api/auth/pi", async (req, res, next) => {
  try {
    const { accessToken } = z.object({ accessToken: z.string().min(1) }).parse(req.body);
    const piUser = await verifyAccessToken(accessToken);
    const user = await prisma.user.upsert({
      where: { piUid: piUser.uid },
      update: { username: piUser.username },
      create: { piUid: piUser.uid, username: piUser.username },
    });
    // Administrateurs : la liste vient de la base (réglage admin_pi_usernames). Le nom d'utilisateur
    // vient de la réponse de Pi, jamais du navigateur.
    const setting = await prisma.appSetting.findUnique({ where: { key: "admin_pi_usernames" } });
    const admins = (setting?.value ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (admins.includes(piUser.username.toLowerCase())) {
      await prisma.adminUser.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
    }
    await maybeNotifyTestnet(user.id);
    res.json({ token: signSession(user.id), user: { id: user.id, username: user.username } });
  } catch (e) {
    next(e);
  }
});

// Catalogue public : seulement les produits publiés et non archivés.
app.get("/api/products", async (req, res, next) => {
  try {
    const q = z
      .object({
        search: z.string().max(100).optional(),
        category: z.string().max(100).optional(),
        availability: z.enum(["AVAILABLE", "OUT_OF_STOCK", "MADE_TO_ORDER", "ON_QUOTE"]).optional(),
        sort: z.enum(["recent", "price_asc", "price_desc"]).default("recent"),
        popular: z.enum(["1"]).optional(),
        // shop = boutique (achat direct, prix défini) ; service = prestations sur devis
        mode: z.enum(["shop", "service"]).optional(),
        limit: z.coerce.number().int().min(1).max(60).default(24),
        page: z.coerce.number().int().min(1).default(1),
      })
      .parse(req.query);
    const where = {
      published: true,
      archived: false,
      ...(q.search ? { name: { contains: q.search, mode: "insensitive" as const } } : {}),
      ...(q.category ? { category: { slug: q.category } } : {}),
      ...(q.availability ? { availability: q.availability } : {}),
      ...(q.popular ? { popular: true } : {}),
      ...(q.mode === "shop" ? { forShop: true, pricePi: { not: null } } : {}),
      ...(q.mode === "service" ? { forService: true } : {}),
    };
    const orderBy =
      q.sort === "price_asc"
        ? { pricePi: { sort: "asc" as const, nulls: "last" as const } }
        : q.sort === "price_desc"
          ? { pricePi: { sort: "desc" as const, nulls: "last" as const } }
          : { createdAt: "desc" as const };
    const [total, items] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        include: { images: { orderBy: { sortOrder: "asc" } }, category: true },
        orderBy,
        take: q.limit,
        skip: (q.page - 1) * q.limit,
      }),
    ]);
    res.json({ total, page: q.page, items });
  } catch (e) {
    next(e);
  }
});

app.get("/api/products/:slug", async (req, res, next) => {
  try {
    const product = await prisma.product.findFirst({
      where: { slug: req.params.slug, published: true, archived: false },
      include: { images: { orderBy: { sortOrder: "asc" } }, category: true },
    });
    if (!product) return res.status(404).json({ error: "Produit introuvable" });
    res.json(product);
  } catch (e) {
    next(e);
  }
});

app.get("/api/categories", async (_req, res, next) => {
  try {
    res.json(await prisma.category.findMany({ orderBy: { sortOrder: "asc" } }));
  } catch (e) {
    next(e);
  }
});

app.use("/api", admin.mediaPublicRouter);
app.use("/api", devRouter);
app.use("/api", notificationsRouter);
app.use("/api", paymentsRouter);
app.use("/api", documentsRouter);
app.use("/api", testnetRouter);
app.use("/api", ordersClientRouter);
app.use("/api", quotes.publicRouter);
app.use("/api", quotes.clientRouter);
app.use("/api/admin", quotes.adminRouter);
app.use("/api/admin", ordersAdminRouter);
app.use("/api/admin", testnetAdminRouter);
app.use("/api/admin", admin.adminRouter);

// Profil : le droit d'administration est lu en base, jamais déduit du compte Pi.
app.get("/api/me", requireUser, async (_req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: res.locals.userId },
      include: { adminUser: true },
    });
    if (!user) return res.status(401).json({ error: "Session invalide" });
    res.json({ id: user.id, username: user.username, isAdmin: !!user.adminUser });
  } catch (e) {
    next(e);
  }
});

app.get("/api/admin/ping", requireAdmin, (_req, res) => res.json({ admin: true }));

// Le serveur sert aussi le site (web/dist) : une seule adresse pour tout.
const webDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../web/dist");
app.use(express.static(webDist));
app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(webDist, "index.html")));

// Gestion centralisée des erreurs
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError) return res.status(400).json({ error: "Données invalides" });
  if (err instanceof PiApiError) {
    // Seule la vérification de connexion (/me) renvoie 401 au navigateur ; une clé API refusée reste une erreur serveur.
    return res.status(err.path === "/me" && err.status === 401 ? 401 : 502).json({ error: "Vérification Pi impossible" });
  }
  console.error(err);
  res.status(500).json({ error: "Erreur serveur" });
});

app.listen(config.PORT, () => console.log(`Serveur démarré sur le port ${config.PORT}`));
