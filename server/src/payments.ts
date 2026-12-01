import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { requireUser } from "./auth.js";
import { config } from "./config.js";
import { deliveryColumns, deliverySchema } from "./delivery.js";
import { prisma } from "./db.js";
import { notify, notifyAdmins } from "./notifications.js";
import { approvePayment, cancelPayment, completePayment, getPayment, PiApiError, type PiPayment } from "./pi.js";

// Paiement Pi utilisateur -> application (U2A).
// Règle d'or : le montant et le produit sont décidés ICI, jamais par le navigateur.
// Le navigateur n'envoie que l'identifiant de paiement Pi et le txid.

export const paymentsRouter = Router();
paymentsRouter.use("/payments", requireUser);

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const sameAmount = (piAmount: number, expected: Prisma.Decimal | string | number) =>
  Math.abs(Number(piAmount) - Number(expected)) < 1e-6;

// Journal : code HTTP et code d'erreur Pi seulement. Ne doit jamais faire échouer le paiement.
async function journal(paymentId: string | null, piPaymentId: string | null, action: string, err?: unknown) {
  try {
    const e = err instanceof PiApiError ? err : null;
    await prisma.piTransaction.create({
      data: {
        paymentId,
        piPaymentId,
        action,
        httpStatus: e ? e.status : err ? null : 200,
        piErrorCode: e?.code ?? null,
      },
    });
  } catch {
    /* journal facultatif */
  }
}

async function callPi<T>(paymentId: string | null, piPaymentId: string, action: string, fn: () => Promise<T>) {
  try {
    const r = await fn();
    await journal(paymentId, piPaymentId, action);
    return r;
  } catch (err) {
    await journal(paymentId, piPaymentId, action, err);
    throw err;
  }
}

const idSchema = z.object({ piPaymentId: z.string().min(1).max(200) });

const prepareSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("ORDER"),
    items: z
      .array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(20) }))
      .min(1)
      .max(50),
    delivery: deliverySchema,
  }),
  z.object({ kind: z.literal("QUOTE_FEE"), quoteId: z.string().uuid() }),
  z.object({ kind: z.literal("QUOTE_SERVICE"), quoteId: z.string().uuid(), delivery: deliverySchema }),
]);

function checkCap(amount: Prisma.Decimal) {
  if (amount.gt(config.PI_MAX_PAYMENT)) {
    throw new HttpError(409, `Montant maximal autorisé pendant la phase de test : ${config.PI_MAX_PAYMENT} Pi.`);
  }
}

function prepared(p: { id: string; amount: Prisma.Decimal }, memo: string) {
  return { paymentId: p.id, amount: Number(p.amount), memo, metadata: { paymentId: p.id } };
}

// 1. Préparation : le serveur calcule le montant et crée (ou réutilise) la ligne de paiement.
paymentsRouter.post(
  "/payments/prepare",
  wrap(async (req, res) => {
    const userId = res.locals.userId as string;
    const body = prepareSchema.parse(req.body);

    if (body.kind === "ORDER") {
      // Quantités regroupées par produit
      const qty = new Map<string, number>();
      for (const i of body.items) qty.set(i.productId, (qty.get(i.productId) ?? 0) + i.quantity);
      const ids = [...qty.keys()];
      const products = await prisma.product.findMany({
        where: { id: { in: ids }, published: true, archived: false, forShop: true, pricePi: { not: null } },
      });
      if (products.length !== ids.length) {
        throw new HttpError(400, "Un article de votre panier n'est plus disponible.");
      }
      let total = new Prisma.Decimal(0);
      for (const p of products) {
        const q = Math.min(qty.get(p.id) ?? 0, 20);
        total = total.plus(new Prisma.Decimal(p.pricePi as Prisma.Decimal).times(q));
      }
      if (total.lte(0)) throw new HttpError(400, "Montant invalide.");
      checkCap(total);

      const cartKey = createHash("sha256")
        .update([...qty.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([id, q]) => `${id}:${q}:`).join("") + total.toString())
        .digest("hex");

      // Préparation identique non démarrée : on la réutilise.
      const existing = await prisma.payment.findFirst({
        where: {
          userId,
          kind: "ORDER",
          status: "CREATED",
          piPaymentId: null,
          order: { cartKey, status: "PENDING_PAYMENT" },
        },
      });
      if (existing && existing.amount.equals(total)) {
        // Même panier : on met seulement à jour l'adresse de livraison de la commande.
        await prisma.order.updateMany({
          where: { id: existing.orderId as string },
          data: { deliveryMode: body.delivery.mode, ...deliveryColumns(body.delivery) },
        });
        return res.json(prepared(existing, "Atelier du Bois : commande"));
      }

      const payment = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const order = await tx.order.create({
          data: {
            userId,
            totalPi: total,
            cartKey,
            deliveryMode: body.delivery.mode,
            ...deliveryColumns(body.delivery),
            items: {
              create: products.map((p: { id: string; name: string; pricePi: Prisma.Decimal | null }) => ({
                productId: p.id,
                name: p.name,
                unitPrice: p.pricePi as Prisma.Decimal,
                quantity: Math.min(qty.get(p.id) ?? 0, 20),
              })),
            },
          },
        });
        return tx.payment.create({
          data: { kind: "ORDER", userId, orderId: order.id, amount: total },
        });
      });
      return res.json(prepared(payment, "Atelier du Bois : commande"));
    }

    // Devis : frais de devis ou paiement de la prestation
    const quote = await prisma.quoteRequest.findFirst({ where: { id: body.quoteId, userId } });
    if (!quote) throw new HttpError(404, "Devis introuvable.");
    let amount: Prisma.Decimal;
    if (body.kind === "QUOTE_FEE") {
      if (quote.status !== "AWAITING_FEE") throw new HttpError(409, "Les frais de ce devis sont déjà réglés.");
      amount = new Prisma.Decimal(quote.feePi);
    } else {
      if (quote.status !== "QUOTE_SENT" || !quote.quoteAmountPi) {
        throw new HttpError(409, "Ce devis ne peut pas être payé.");
      }
      if (quote.quoteValidUntil && quote.quoteValidUntil.getTime() < Date.now()) {
        throw new HttpError(409, "Ce devis a expiré. Demandez un nouveau devis au menuisier.");
      }
      amount = new Prisma.Decimal(quote.quoteAmountPi);
      // L'adresse de livraison est enregistrée avec le devis avant le paiement.
      await prisma.quoteRequest.updateMany({
        where: { id: quote.id, userId, status: "QUOTE_SENT" },
        data: { deliveryMode: body.delivery.mode, ...deliveryColumns(body.delivery) },
      });
    }
    checkCap(amount);
    const existing = await prisma.payment.findFirst({
      where: { userId, kind: body.kind, quoteRequestId: quote.id, status: "CREATED", piPaymentId: null },
    });
    const memo = body.kind === "QUOTE_FEE" ? "Atelier du Bois : frais de devis" : "Atelier du Bois : prestation sur devis";
    if (existing && existing.amount.equals(amount)) return res.json(prepared(existing, memo));
    const payment = await prisma.payment.create({
      data: { kind: body.kind, userId, quoteRequestId: quote.id, amount },
    });
    res.json(prepared(payment, memo));
  }),
);

// Retrouve notre paiement à partir de l'objet Pi (metadata.paymentId) en vérifiant le propriétaire.
async function ownedPayment(userId: string, pi: PiPayment, piPaymentId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || pi.user_uid !== user.piUid) throw new HttpError(403, "Ce paiement ne vous appartient pas.");
  const metaId = typeof pi.metadata?.paymentId === "string" ? pi.metadata.paymentId : null;
  const payment = await prisma.payment.findFirst({
    where: { userId, OR: [{ piPaymentId }, ...(metaId ? [{ id: metaId }] : [])] },
  });
  return { user, payment };
}

// Marque le paiement comme terminé et met à jour la commande ou le devis. Idempotent.
export async function finalize(paymentId: string, txid: string) {
  const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const claimed = await tx.payment.updateMany({
      where: { id: paymentId, status: { not: "COMPLETED" } },
      data: { status: "COMPLETED", txid, completedAt: new Date() },
    });
    if (claimed.count === 0) return null; // déjà finalisé
    const p = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    if (p.kind === "ORDER" && p.orderId) {
      await tx.order.updateMany({
        where: { id: p.orderId, status: "PENDING_PAYMENT" },
        data: { status: "PAID", paidAt: new Date() },
      });
    } else if (p.kind === "QUOTE_FEE" && p.quoteRequestId) {
      await tx.quoteRequest.updateMany({
        where: { id: p.quoteRequestId, status: "AWAITING_FEE" },
        data: { status: "SUBMITTED" },
      });
    } else if (p.kind === "QUOTE_SERVICE" && p.quoteRequestId) {
      await tx.quoteRequest.updateMany({
        where: { id: p.quoteRequestId, status: "QUOTE_SENT" },
        data: { status: "PAID" },
      });
    }
    return p;
  });
  if (!result) return false;
  // Notifications après la transaction : leur échec ne doit pas annuler le paiement.
  try {
    if (result.userId) await notify(result.userId, "Paiement confirmé", "Merci, votre paiement Pi est bien reçu.", result.kind === "ORDER" ? "/profil" : "/mes-devis");
    if (result.kind === "QUOTE_FEE") await notifyAdmins("Nouvelle demande de devis", "Les frais de devis sont payés.", "/admin/devis");
    if (result.kind === "QUOTE_SERVICE") await notifyAdmins("Devis accepté et payé", "Un client a payé sa prestation.", "/admin/devis");
    if (result.kind === "ORDER") await notifyAdmins("Nouvelle commande payée", "Une commande vient d'être réglée.", "/admin");
  } catch {
    /* notification facultative */
  }
  return true;
}

// 2. Approbation : appelée par onReadyForServerApproval.
paymentsRouter.post(
  "/payments/approve",
  wrap(async (req, res) => {
    const userId = res.locals.userId as string;
    const { piPaymentId } = idSchema.parse(req.body);
    const pi = await callPi(null, piPaymentId, "get", () => getPayment(piPaymentId));
    const { payment } = await ownedPayment(userId, pi, piPaymentId);
    if (!payment) throw new HttpError(404, "Paiement inconnu.");
    if (payment.status === "COMPLETED") return res.json({ ok: true, already: true });
    if (payment.status === "CANCELLED" || pi.status.cancelled || pi.status.user_cancelled) {
      throw new HttpError(409, "Ce paiement a été annulé.");
    }
    if (!sameAmount(pi.amount, payment.amount)) throw new HttpError(409, "Le montant ne correspond pas.");
    if (payment.piPaymentId && payment.piPaymentId !== piPaymentId) throw new HttpError(409, "Paiement déjà associé.");

    // La commande ou le devis doit toujours attendre ce paiement.
    if (payment.orderId) {
      const o = await prisma.order.findUnique({ where: { id: payment.orderId } });
      if (!o || o.status !== "PENDING_PAYMENT") throw new HttpError(409, "Cette commande n'attend plus de paiement.");
    }
    if (payment.quoteRequestId) {
      const q = await prisma.quoteRequest.findUnique({ where: { id: payment.quoteRequestId } });
      const expected = payment.kind === "QUOTE_FEE" ? "AWAITING_FEE" : "QUOTE_SENT";
      if (!q || q.status !== expected) throw new HttpError(409, "Ce devis n'attend plus ce paiement.");
    }

    const linked = await prisma.payment.updateMany({
      where: { id: payment.id, OR: [{ piPaymentId: null }, { piPaymentId }] },
      data: { piPaymentId },
    });
    if (linked.count === 0) throw new HttpError(409, "Paiement déjà associé.");
    if (!pi.status.developer_approved) await callPi(payment.id, piPaymentId, "approve", () => approvePayment(piPaymentId));
    await prisma.payment.updateMany({ where: { id: payment.id, status: "CREATED" }, data: { status: "APPROVED" } });
    res.json({ ok: true });
  }),
);

// Vérifie l'état Pi puis finalise (utilisé par /complete et /incomplete).
async function verifyAndComplete(userId: string, piPaymentId: string, txidFromClient?: string) {
  const pi = await callPi(null, piPaymentId, "get", () => getPayment(piPaymentId));
  const { payment } = await ownedPayment(userId, pi, piPaymentId);
  if (!payment) throw new HttpError(404, "Paiement inconnu.");
  if (payment.status === "COMPLETED") return { already: true };
  if (!sameAmount(pi.amount, payment.amount)) throw new HttpError(409, "Le montant ne correspond pas.");
  if (!pi.status.developer_approved) throw new HttpError(409, "Paiement non approuvé.");
  if (pi.status.cancelled || pi.status.user_cancelled) throw new HttpError(409, "Ce paiement a été annulé.");
  const txid = pi.transaction?.txid;
  const verified = pi.status.transaction_verified || pi.transaction?.verified === true;
  if (!txid || !verified) throw new HttpError(409, "Transaction non vérifiée sur la blockchain.");
  if (txidFromClient && txidFromClient !== txid) throw new HttpError(409, "Transaction inattendue.");
  if (!pi.status.developer_completed) {
    await callPi(payment.id, piPaymentId, "complete", () => completePayment(piPaymentId, txid));
  }
  await prisma.payment.updateMany({ where: { id: payment.id, piPaymentId: null }, data: { piPaymentId } });
  const done = await finalize(payment.id, txid);
  return { already: !done };
}

// 3. Finalisation : appelée par onReadyForServerCompletion.
paymentsRouter.post(
  "/payments/complete",
  wrap(async (req, res) => {
    const { piPaymentId, txid } = idSchema.extend({ txid: z.string().min(1).max(200) }).parse(req.body);
    const r = await verifyAndComplete(res.locals.userId, piPaymentId, txid);
    res.json({ ok: true, ...r });
  }),
);

// 4. Annulation par l'utilisateur (onCancel) : le paiement n'a jamais été finalisé.
paymentsRouter.post(
  "/payments/cancel",
  wrap(async (req, res) => {
    const userId = res.locals.userId as string;
    const { piPaymentId } = idSchema.parse(req.body);
    const payment = await prisma.payment.findFirst({ where: { userId, piPaymentId } });
    if (!payment) return res.json({ ok: true });
    if (payment.status === "COMPLETED") return res.status(409).json({ error: "Ce paiement est déjà confirmé." });
    await prisma.payment.updateMany({
      where: { id: payment.id, status: { in: ["CREATED", "APPROVED"] } },
      data: { status: "CANCELLED" },
    });
    await journal(payment.id, piPaymentId, "cancel-local");
    res.json({ ok: true });
  }),
);

// 5. Paiement interrompu (onIncompletePaymentFound) : on finalise ou on annule selon l'état chez Pi.
paymentsRouter.post(
  "/payments/incomplete",
  wrap(async (req, res) => {
    const userId = res.locals.userId as string;
    const { piPaymentId } = idSchema.parse(req.body);
    const pi = await callPi(null, piPaymentId, "get", () => getPayment(piPaymentId));
    const { payment } = await ownedPayment(userId, pi, piPaymentId);

    if (pi.status.cancelled || pi.status.user_cancelled) {
      if (payment && payment.status !== "COMPLETED") {
        await prisma.payment.updateMany({ where: { id: payment.id, status: { not: "COMPLETED" } }, data: { status: "CANCELLED" } });
      }
      return res.json({ ok: true, state: "cancelled" });
    }

    const txid = pi.transaction?.txid;
    const verified = pi.status.transaction_verified || pi.transaction?.verified === true;
    if (txid && verified && pi.status.developer_approved) {
      if (payment) {
        const r = await verifyAndComplete(userId, piPaymentId, txid);
        return res.json({ ok: true, state: "completed", ...r });
      }
      // Paiement de notre application sans ligne locale : on le clôt chez Pi pour débloquer l'utilisateur.
      if (!pi.status.developer_completed) await callPi(null, piPaymentId, "complete", () => completePayment(piPaymentId, txid));
      return res.json({ ok: true, state: "completed" });
    }

    // Pas de transaction vérifiée : on annule chez Pi (point d'accès non documenté, voir pi.ts) puis en local.
    try {
      await callPi(payment?.id ?? null, piPaymentId, "cancel", () => cancelPayment(piPaymentId));
    } catch {
      return res.status(502).json({ error: "Paiement en attente : réessayez dans un instant." });
    }
    if (payment) {
      await prisma.payment.updateMany({ where: { id: payment.id, status: { not: "COMPLETED" } }, data: { status: "CANCELLED" } });
    }
    res.json({ ok: true, state: "cancelled" });
  }),
);

// Les erreurs métier sortent avec leur message en français ; les autres vont au gestionnaire central.
export function paymentsErrorHandler(err: unknown, _req: Request, res: Response, next: NextFunction) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof z.ZodError) {
    return res.status(400).json({ error: "Informations invalides : vérifiez notamment l'adresse de livraison." });
  }
  next(err);
}

paymentsRouter.use(paymentsErrorHandler);
