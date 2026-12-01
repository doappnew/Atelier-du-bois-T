import { Router } from "express";
import { requireUser } from "./auth.js";
import { prisma } from "./db.js";

export async function notify(userId: string, title: string, body: string, link?: string) {
  await prisma.notification.create({ data: { userId, title, body, link } });
}

// Prévient tous les administrateurs (prestataires).
export async function notifyAdmins(title: string, body: string, link?: string) {
  const admins = await prisma.adminUser.findMany({ select: { userId: true } });
  if (admins.length === 0) return;
  await prisma.notification.createMany({ data: admins.map((a) => ({ userId: a.userId, title, body, link })) });
}

export const notificationsRouter = Router();
notificationsRouter.use("/notifications", requireUser);

notificationsRouter.get("/notifications", async (_req, res, next) => {
  try {
    const userId = res.locals.userId as string;
    const [items, unread] = await Promise.all([
      prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 30 }),
      prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    res.json({ unread, items });
  } catch (e) {
    next(e);
  }
});

notificationsRouter.post("/notifications/read-all", async (_req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: res.locals.userId, readAt: null },
      data: { readAt: new Date() },
    });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

notificationsRouter.post("/notifications/:id/read", async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: res.locals.userId, readAt: null },
      data: { readAt: new Date() },
    });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});
