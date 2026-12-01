import { Router, type NextFunction, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { A2uError, submitA2uPayment } from "./a2u.js";
import { requireAdmin, requireUser } from "./auth.js";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { notify } from "./notifications.js";
import { cancelPayment, completePayment, createA2uPayment, PiApiError } from "./pi.js";

// Deux tests Testnet :
//  - test de paiement (U2A) : facultatif, ouvert à tous, avec le paiement existant ;
//  - test de réception (A2U) : l'application envoie un petit montant de test, limité à 5 pionniers.

export const MAX_PIONEERS = 5;
export const CLOSED_KEY = "testnet_tests_closed";
// Repère posé sur les commandes de paiement d'essai (pour les compter côté administration).
export const TEST_ORDER_NOTE = "TEST_TESTNET";
export const TESTNET_NOTIF_TITLE = "Deux tests Testnet";
const NOTIF_BODY =
  "Deux tests Testnet : (1) facultatif, payez un petit montant d'essai ; (2) cinq pionniers peuvent recevoir un petit envoi de test. Ouvrez Profil pour y participer. Aucun Pi réel n'est utilisé.";

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

// Le test de réception n'existe que si tout est configuré. Rien n'est jamais envoyé sans PI_WALLET_SEED.
export const receptionConfigured = () =>
  config.TESTNET_PAYOUT === "1" && !!config.PI_API_KEY && !!config.PI_WALLET_SEED;
export const payoutAmount = () => Math.min(config.TESTNET_PAYOUT_AMOUNT, 1);

export async function isClosed() {
  const s = await prisma.appSetting.findUnique({ where: { key: CLOSED_KEY } });
  return s?.value === "1";
}
const slotsTaken = () => prisma.testnetPayout.count({ where: { status: { not: "FAILED" } } });
const dropNotifications = (userId?: string) =>
  prisma.notification.deleteMany({ where: { title: TESTNET_NOTIF_TITLE, ...(userId ? { userId } : {}) } });

// Notification unique par compte, à la première connexion. Jamais si tout est clos, plein ou désactivé.
export async function maybeNotifyTestnet(userId: string) {
  try {
    if (!receptionConfigured() || (await isClosed()) || (await slotsTaken()) >= MAX_PIONEERS) return;
    // Le repère garantit « une seule fois », même si la notification est supprimée ensuite.
    try {
      await prisma.appSetting.create({ data: { key: `testnet_notified_${userId}`, value: "1" } });
    } catch {
      return;
    }
    await notify(userId, TESTNET_NOTIF_TITLE, NOTIF_BODY, "/profil");
  } catch {
    /* la connexion ne doit jamais échouer à cause de ce message */
  }
}

// Journal : code HTTP et code d'erreur seulement.
async function journal(userId: string, piPaymentId: string | null, action: string, err?: unknown) {
  let httpStatus: number | null = err ? null : 200;
  let code: string | null = null;
  if (err instanceof PiApiError) {
    httpStatus = err.status;
    code = err.code;
  } else if (err instanceof A2uError) {
    httpStatus = err.status;
    code = err.code;
  } else if (err) code = "error";
  if (err) console.error(`A2U ${action} -> ${httpStatus ?? "-"} ${code ?? ""}`);
  try {
    await prisma.piTransaction.create({ data: { piPaymentId, action: `a2u-${action}`, httpStatus, piErrorCode: code } });
  } catch {
    /* journal facultatif */
  }
}

// Réserve la place du pionnier AVANT d'appeler Pi. Un verrou court évite de dépasser 5 comptes
// et la clé primaire (userId) empêche un double envoi par deux requêtes simultanées.
async function claim(userId: string, amount: number): Promise<"ok" | "already" | "full"> {
  return prisma.$transaction(async (tx: any) => {
    await tx.$executeRaw`select pg_advisory_xact_lock(770601)`;
    const existing = await tx.testnetPayout.findUnique({ where: { userId } });
    if (existing && existing.status !== "FAILED") return "already";
    const taken = await tx.testnetPayout.count({ where: { status: { not: "FAILED" } } });
    if (taken >= MAX_PIONEERS) return "full";
    if (existing) {
      await tx.testnetPayout.update({
        where: { userId },
        data: { status: "PENDING", amount, piPaymentId: null, txid: null, createdAt: new Date() },
      });
    } else {
      await tx.testnetPayout.create({ data: { userId, amount } });
    }
    return "ok";
  });
}

async function runPayout(userId: string, uid: string, amount: number): Promise<"done" | "pending" | "failed"> {
  let piId: string | null = null;
  let txid: string | null = null;
  try {
    const dto = await createA2uPayment({
      amount,
      memo: "Test de réception Testnet - Atelier du Bois",
      metadata: { purpose: "testnet-reception" },
      uid,
    });
    piId = dto.identifier;
    await journal(userId, piId, "create");
    await prisma.testnetPayout.updateMany({ where: { userId }, data: { piPaymentId: piId } });
    // Sécurité : on n'envoie que sur Pi Testnet, jamais sur le réseau principal.
    if (dto.network !== "Pi Testnet") throw new A2uError("not_testnet");
    const to = dto.to_address ?? dto.recipient;
    if (!to) throw new A2uError("no_recipient");
    txid = await submitA2uPayment(piId, to, amount, dto.from_address);
    await journal(userId, piId, "submit");
    await prisma.testnetPayout.updateMany({ where: { userId }, data: { txid } });
    try {
      await completePayment(piId, txid);
    } catch {
      await completePayment(piId, txid); // une seconde tentative, puis on laisse EN ATTENTE
    }
    await journal(userId, piId, "complete");
    await prisma.testnetPayout.updateMany({ where: { userId }, data: { status: "COMPLETED" } });
    await dropNotifications(userId);
    if ((await slotsTaken()) >= MAX_PIONEERS) await dropNotifications();
    await notify(userId, "Envoi de test reçu", "Vous avez reçu votre envoi de test (réseau Pi Testnet).", "/profil").catch(() => {});
    return "done";
  } catch (err) {
    await journal(userId, piId, txid ? "complete" : "failed", err);
    if (txid) return "pending"; // l'argent est parti : on garde la ligne pour bloquer tout second envoi
    if (piId) await cancelPayment(piId).catch(() => undefined);
    await prisma.testnetPayout.updateMany({ where: { userId, status: "PENDING" }, data: { status: "FAILED" } });
    return "failed";
  }
}

export const testnetRouter = Router();
testnetRouter.use("/testnet-payout", requireUser);
testnetRouter.use("/testnet-status", requireUser);

// 5 requêtes par heure et par compte
const payoutLimiter = rateLimit({
  windowMs: 3_600_000,
  limit: 5,
  keyGenerator: (_req, res) => String(res.locals.userId),
  message: { error: "Trop de tentatives. Réessayez plus tard." },
});

testnetRouter.post(
  "/testnet-payout",
  payoutLimiter,
  wrap(async (_req, res) => {
    const userId = res.locals.userId as string;
    if (!receptionConfigured() || (await isClosed())) return res.status(404).json({ error: "Indisponible" });
    const amount = payoutAmount();
    const c = await claim(userId, amount);
    if (c === "already") return res.status(409).json({ error: "Vous avez déjà demandé votre envoi de test." });
    if (c === "full") return res.status(403).json({ error: "Le nombre maximal de pionniers du test est atteint." });
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(401).json({ error: "Session invalide" });
    const r = await runPayout(userId, user.piUid, amount);
    if (r === "done") return res.json({ ok: true });
    if (r === "pending") return res.status(202).json({ ok: true, pending: true, message: "Envoi effectué, confirmation en cours." });
    res.status(502).json({ error: "L'envoi de test n'a pas pu être effectué. Réessayez plus tard." });
  }),
);

testnetRouter.get(
  "/testnet-status",
  wrap(async (_req, res) => {
    const userId = res.locals.userId as string;
    const closed = await isClosed();
    const row = await prisma.testnetPayout.findUnique({ where: { userId } });
    const received = !!row && (row.status === "COMPLETED" || (row.status === "PENDING" && !!row.txid));
    const pending = !!row && row.status === "PENDING";
    const available = receptionConfigured() && !closed && !received && !pending && (await slotsTaken()) < MAX_PIONEERS;
    // Dès que le test de réception n'est plus proposé, le message d'accueil disparaît aussi.
    if (!available) await dropNotifications(userId);
    res.json({ available, received, closed });
  }),
);

// ---------- Administration ----------
export const testnetAdminRouter = Router();
testnetAdminRouter.use("/testnet", requireAdmin);

testnetAdminRouter.get(
  "/testnet",
  wrap(async (_req, res) => {
    const [rows, taken, closed, paymentTests] = await Promise.all([
      prisma.testnetPayout.findMany({
        select: { status: true, amount: true, createdAt: true, user: { select: { username: true } } },
        orderBy: { createdAt: "asc" },
      }),
      slotsTaken(),
      isClosed(),
      prisma.payment.count({ where: { status: "COMPLETED", order: { deliveryNote: TEST_ORDER_NOTE } } }),
    ]);
    res.json({
      max: MAX_PIONEERS,
      served: rows.filter((r: { status: string }) => r.status === "COMPLETED").length,
      taken,
      closed,
      paymentTests,
      receptionConfigured: receptionConfigured(),
      pioneers: rows.map((r: { status: string; amount: unknown; createdAt: Date; user: { username: string } }) => ({
        username: r.user.username,
        status: r.status,
        amount: Number(r.amount),
        createdAt: r.createdAt,
      })),
    });
  }),
);

testnetAdminRouter.post(
  "/testnet/close",
  wrap(async (req, res) => {
    z.object({}).parse(req.body ?? {});
    await prisma.appSetting.upsert({
      where: { key: CLOSED_KEY },
      update: { value: "1" },
      create: { key: CLOSED_KEY, value: "1" },
    });
    await dropNotifications();
    res.json({ ok: true });
  }),
);
