import { timingSafeEqual } from "node:crypto";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { signSession } from "./auth.js";
import { config } from "./config.js";
import { prisma } from "./db.js";

// ACCÈS DÉVELOPPEUR TEMPORAIRE
// Désactivé tant que DEV_ACCESS_CODE est vide. Pour le couper : supprimer cette variable dans Render
// (puis, à la fin du développement, supprimer ce fichier et le bouton dans web/src/pages/Profil.tsx).
export const devRouter = Router();

const enabled = () => config.DEV_ACCESS_CODE.length >= 12;

devRouter.get("/dev/enabled", (_req, res) => res.json({ enabled: enabled() }));

devRouter.post("/dev/login", rateLimit({ windowMs: 60_000, limit: 5 }), async (req, res, next) => {
  try {
    if (!enabled()) return res.status(404).json({ error: "Introuvable" });
    const { code } = z.object({ code: z.string().min(1).max(200) }).parse(req.body);
    const a = Buffer.from(code);
    const b = Buffer.from(config.DEV_ACCESS_CODE);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      console.warn("Accès développeur : code refusé");
      return res.status(401).json({ error: "Code incorrect" });
    }
    const user = await prisma.user.upsert({
      where: { piUid: "dev-access" },
      update: {},
      create: { piUid: "dev-access", username: "développeur" },
    });
    await prisma.adminUser.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
    console.warn("Accès développeur : session ouverte");
    res.json({ token: signSession(user.id), user: { id: user.id, username: user.username } });
  } catch (e) {
    next(e);
  }
});
