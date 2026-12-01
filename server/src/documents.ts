import { Router, type NextFunction, type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { requireUser } from "./auth.js";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { quotePdf, receiptPdf } from "./pdf.js";

// Téléchargement des PDF. Le navigateur ne peut pas envoyer l'en-tête d'autorisation sur un simple lien :
// on crée donc d'abord un lien signé qui expire en 5 minutes, valable pour un seul document.

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

export const documentsRouter = Router();

const linkSchema = z.object({ kind: z.enum(["quote", "receipt"]), id: z.string().uuid() });

documentsRouter.post(
  "/documents/link",
  requireUser,
  wrap(async (req, res) => {
    const userId = res.locals.userId as string;
    const { kind, id } = linkSchema.parse(req.body);
    const isAdmin = !!(await prisma.adminUser.findUnique({ where: { userId } }));
    if (kind === "quote") {
      const q = await prisma.quoteRequest.findUnique({ where: { id }, select: { userId: true, quoteNumber: true } });
      if (!q || !q.quoteNumber || (q.userId !== userId && !isAdmin)) return res.status(404).json({ error: "Document introuvable." });
    } else {
      const p = await prisma.payment.findUnique({ where: { id }, select: { userId: true, status: true } });
      if (!p || p.status !== "COMPLETED" || (p.userId !== userId && !isAdmin)) {
        return res.status(404).json({ error: "Document introuvable." });
      }
    }
    const token = jwt.sign({ purpose: "doc", kind, id }, config.JWT_SECRET, { expiresIn: "5m" });
    res.json({ url: `/api/documents/${token}` });
  }),
);

documentsRouter.get(
  "/documents/:token",
  wrap(async (req, res) => {
    let claim: { purpose?: string; kind?: string; id?: string };
    try {
      claim = jwt.verify(req.params.token, config.JWT_SECRET) as typeof claim;
    } catch {
      return res.status(401).type("text/plain").send("Lien expiré : revenez dans l'application et recommencez.");
    }
    if (claim.purpose !== "doc" || !claim.id) return res.status(401).type("text/plain").send("Lien invalide.");

    let pdf: Buffer;
    let name: string;
    if (claim.kind === "quote") {
      const q = await prisma.quoteRequest.findUnique({ where: { id: claim.id }, include: { user: true } });
      if (!q || !q.quoteNumber) return res.status(404).type("text/plain").send("Introuvable.");
      pdf = await quotePdf({
        quoteNumber: q.quoteNumber,
        sentAt: q.quoteSentAt,
        validUntil: q.quoteValidUntil,
        customerName: q.customerName,
        phone: q.phone,
        username: q.user.username,
        furnitureType: q.furnitureType,
        description: q.description,
        dimensions: q.quoteDimensions ?? q.dimensions,
        wood: q.quoteWood ?? q.woodType,
        finish: q.quoteFinish,
        lines: (q.quoteLines as { designation: string; detail?: string; quantity: number; unitPricePi: number }[] | null) ?? [],
        totalPi: Number(q.quoteAmountPi ?? 0),
        delayDays: q.quoteDelayDays,
        warranty: q.quoteWarranty,
        notes: q.quoteNotes,
        delivery: { name: q.deliveryName, phone: q.deliveryPhone, city: q.deliveryCity, address: q.deliveryAddress },
      });
      name = `devis-${q.quoteNumber}.pdf`;
    } else if (claim.kind === "receipt") {
      const p = await prisma.payment.findUnique({
        where: { id: claim.id },
        include: { user: true, order: { include: { items: true } }, quoteRequest: true },
      });
      if (!p || p.status !== "COMPLETED") return res.status(404).type("text/plain").send("Introuvable.");
      const number = `REC-${p.id.slice(0, 8).toUpperCase()}`;
      const o = p.order;
      const q = p.quoteRequest;
      const d = o
        ? { mode: o.deliveryMode, name: o.deliveryName, phone: o.deliveryPhone, city: o.deliveryCity, address: o.deliveryAddress, note: o.deliveryNote }
        : q && q.deliveryName
          ? { mode: q.deliveryMode, name: q.deliveryName, phone: q.deliveryPhone, city: q.deliveryCity, address: q.deliveryAddress, note: q.deliveryNote }
          : null;
      pdf = await receiptPdf({
        number,
        paidAt: p.completedAt,
        amount: Number(p.amount),
        kind: p.kind,
        customer: p.user?.username ?? "-",
        txid: p.txid,
        quoteNumber: q?.quoteNumber,
        quoteLabel: q?.furnitureType,
        items: o?.items.map((i: { name: string; quantity: number; unitPrice: unknown }) => ({
          name: i.name,
          quantity: i.quantity,
          unitPrice: Number(i.unitPrice),
        })),
        delivery: p.kind === "QUOTE_FEE" ? null : d,
      });
      name = `recu-${number}.pdf`;
    } else {
      return res.status(400).type("text/plain").send("Type de document inconnu.");
    }
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
    res.setHeader("Cache-Control", "private, no-store");
    res.send(pdf);
  }),
);
