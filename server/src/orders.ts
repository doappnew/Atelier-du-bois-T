import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { requireAdmin, requireUser } from "./auth.js";
import { prisma } from "./db.js";
import { notify } from "./notifications.js";

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

// ---------- Client : ses commandes payées ----------
export const ordersClientRouter = Router();
ordersClientRouter.use("/orders", requireUser);

ordersClientRouter.get(
  "/orders/mine",
  wrap(async (_req, res) => {
    res.json(
      await prisma.order.findMany({
        where: { userId: res.locals.userId, status: { not: "PENDING_PAYMENT" } },
        select: {
          id: true,
          status: true,
          totalPi: true,
          paidAt: true,
          deliveryMode: true,
          deliveryCity: true,
          deliveryAddress: true,
          items: { select: { name: true, quantity: true, unitPrice: true } },
          payments: { where: { status: "COMPLETED" }, select: { id: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
    );
  }),
);

// ---------- Prestataire : commandes payées et suivi ----------
export const ordersAdminRouter = Router();
ordersAdminRouter.use(requireAdmin);

ordersAdminRouter.get(
  "/orders",
  wrap(async (_req, res) => {
    res.json(
      await prisma.order.findMany({
        where: { status: { not: "PENDING_PAYMENT" } },
        select: {
          id: true,
          status: true,
          totalPi: true,
          paidAt: true,
          deliveryMode: true,
          deliveryName: true,
          deliveryPhone: true,
          deliveryCity: true,
          deliveryAddress: true,
          deliveryNote: true,
          deliveryLat: true,
          deliveryLng: true,
          user: { select: { username: true } },
          items: { select: { name: true, quantity: true, unitPrice: true } },
          payments: { where: { status: "COMPLETED" }, select: { id: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    );
  }),
);

const NEXT: Record<string, { to: "IN_PRODUCTION" | "READY" | "SHIPPED" | "DELIVERED"; msg: string }> = {
  PAID: { to: "IN_PRODUCTION", msg: "Votre commande est en préparation." },
  IN_PRODUCTION: { to: "READY", msg: "Votre commande est prête." },
  READY: { to: "SHIPPED", msg: "Votre commande est en cours de livraison." },
  SHIPPED: { to: "DELIVERED", msg: "Votre commande est livrée. Merci !" },
};

ordersAdminRouter.post(
  "/orders/:id/advance",
  wrap(async (req, res) => {
    const { from } = z.object({ from: z.enum(["PAID", "IN_PRODUCTION", "READY", "SHIPPED"]) }).parse(req.body);
    const step = NEXT[from];
    const r = await prisma.order.updateMany({ where: { id: req.params.id, status: from }, data: { status: step.to } });
    if (r.count === 0) return res.status(409).json({ error: "Cette commande a déjà changé d'état." });
    const o = await prisma.order.findUnique({ where: { id: req.params.id }, select: { userId: true } });
    if (o) await notify(o.userId, "Suivi de commande", step.msg, "/mes-commandes");
    res.json({ ok: true, status: step.to });
  }),
);
