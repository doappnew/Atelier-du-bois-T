import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { requireAdmin, requireUser } from "./auth.js";
import { prisma } from "./db.js";
import { notify, notifyAdmins } from "./notifications.js";

// Parcours d'un devis (les paiements Pi des étapes 1 et 4 sont branchés à l'étape « paiements ») :
//  1. AWAITING_FEE : demande créée, frais de devis à payer
//  2. SUBMITTED    : frais payés, le prestataire voit la demande
//  3. QUOTE_SENT   : le prestataire a établi le devis et le montant
//  4. PAID         : le client a accepté et payé (ou REFUSED s'il refuse)
//  5. SCHEDULED    : le prestataire programme la prestation, puis COMPLETED

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

const FEE_KEY = "quote_fee_pi";

async function getQuoteFee(): Promise<number | null> {
  const s = await prisma.appSetting.findUnique({ where: { key: FEE_KEY } });
  const n = s ? Number(s.value) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

const publicQuote = {
  id: true,
  productId: true,
  customerName: true,
  phone: true,
  furnitureType: true,
  dimensions: true,
  woodType: true,
  description: true,
  status: true,
  feePi: true,
  quoteAmountPi: true,
  quoteDetails: true,
  quoteSentAt: true,
  scheduledFor: true,
  createdAt: true,
  product: { select: { name: true, slug: true } },
} as const;

async function notifyQuoteOwner(quoteId: string, title: string, body: string) {
  const q = await prisma.quoteRequest.findUnique({ where: { id: quoteId }, select: { userId: true } });
  if (q) await notify(q.userId, title, body, "/mes-devis");
}

// ---------- Public ----------
export const publicRouter = Router();

publicRouter.get(
  "/settings/quote-fee",
  wrap(async (_req, res) => {
    res.json({ feePi: await getQuoteFee() });
  }),
);

// ---------- Client connecté ----------
export const clientRouter = Router();
clientRouter.use("/quotes", requireUser);

const createSchema = z.object({
  productId: z.string().uuid().optional(),
  customerName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(6).max(30),
  furnitureType: z.string().trim().min(2).max(100),
  dimensions: z.string().trim().max(200).optional(),
  woodType: z.string().trim().max(100).optional(),
  description: z.string().trim().min(10).max(2000),
});

clientRouter.post(
  "/quotes",
  wrap(async (req, res) => {
    const data = createSchema.parse(req.body);
    // Les frais viennent du serveur, jamais du navigateur : le prix de la prestation choisie (0,1 ou 0,5 π, etc.),
    // sinon le réglage général pour une demande libre.
    let fee: number | null = null;
    if (data.productId) {
      const p = await prisma.product.findFirst({
        where: { id: data.productId, published: true, archived: false, forService: true },
      });
      if (!p) return res.status(400).json({ error: "Prestation introuvable" });
      fee = p.pricePi !== null && Number(p.pricePi) > 0 ? Number(p.pricePi) : null;
    }
    if (fee === null) fee = await getQuoteFee();
    if (fee === null) return res.status(503).json({ error: "Les frais de devis ne sont pas encore définis." });
    const quote = await prisma.quoteRequest.create({
      data: { ...data, userId: res.locals.userId, feePi: fee },
      select: publicQuote,
    });
    await notifyAdmins("Nouvelle demande de devis", `${data.customerName} : ${data.furnitureType}`, "/admin/devis");
    res.status(201).json(quote);
  }),
);

clientRouter.get(
  "/quotes/mine",
  wrap(async (_req, res) => {
    res.json(
      await prisma.quoteRequest.findMany({
        where: { userId: res.locals.userId },
        select: publicQuote,
        orderBy: { createdAt: "desc" },
      }),
    );
  }),
);

// Le client refuse un devis reçu. L'acceptation passe par le paiement Pi (étape paiements).
clientRouter.post(
  "/quotes/:id/refuse",
  wrap(async (req, res) => {
    const r = await prisma.quoteRequest.updateMany({
      where: { id: req.params.id, userId: res.locals.userId, status: "QUOTE_SENT" },
      data: { status: "REFUSED" },
    });
    if (r.count === 0) return res.status(409).json({ error: "Ce devis ne peut plus être refusé." });
    await notifyAdmins("Devis refusé", "Un client a refusé son devis.", "/admin/devis");
    res.json({ ok: true });
  }),
);

// ---------- Prestataire (admin) ----------
export const adminRouter = Router();
adminRouter.use(requireAdmin);

adminRouter.get(
  "/quotes",
  wrap(async (req, res) => {
    const { status } = z
      .object({
        status: z
          .enum(["AWAITING_FEE", "SUBMITTED", "QUOTE_SENT", "REFUSED", "PAID", "SCHEDULED", "COMPLETED", "CANCELLED"])
          .optional(),
      })
      .parse(req.query);
    res.json(
      await prisma.quoteRequest.findMany({
        where: status ? { status } : { status: { not: "AWAITING_FEE" } },
        select: { ...publicQuote, adminNote: true, imageUrl: true, user: { select: { username: true } } },
        orderBy: { createdAt: "desc" },
      }),
    );
  }),
);

// Le prestataire établit le devis : montant et détail. Seulement après paiement des frais.
adminRouter.post(
  "/quotes/:id/send",
  wrap(async (req, res) => {
    const body = z
      .object({ amountPi: z.coerce.number().positive().max(1_000_000), details: z.string().trim().min(5).max(4000) })
      .parse(req.body);
    const r = await prisma.quoteRequest.updateMany({
      where: { id: req.params.id, status: "SUBMITTED" },
      data: { status: "QUOTE_SENT", quoteAmountPi: body.amountPi, quoteDetails: body.details, quoteSentAt: new Date() },
    });
    if (r.count === 0) return res.status(409).json({ error: "Cette demande n'attend pas de devis." });
    await notifyQuoteOwner(req.params.id, "Votre devis est prêt", `Montant : ${body.amountPi} π. Ouvrez Mes devis pour payer ou refuser.`);
    res.json({ ok: true });
  }),
);

// Après l'acceptation et le paiement du client, le prestataire programme la prestation.
adminRouter.post(
  "/quotes/:id/schedule",
  wrap(async (req, res) => {
    const { date } = z.object({ date: z.coerce.date() }).parse(req.body);
    const r = await prisma.quoteRequest.updateMany({
      where: { id: req.params.id, status: "PAID" },
      data: { status: "SCHEDULED", scheduledFor: date },
    });
    if (r.count === 0) return res.status(409).json({ error: "Cette prestation ne peut pas être programmée." });
    await notifyQuoteOwner(req.params.id, "Prestation programmée", `Prévue le ${date.toLocaleDateString("fr-FR")}.`);
    res.json({ ok: true });
  }),
);

adminRouter.post(
  "/quotes/:id/complete",
  wrap(async (req, res) => {
    const r = await prisma.quoteRequest.updateMany({
      where: { id: req.params.id, status: "SCHEDULED" },
      data: { status: "COMPLETED" },
    });
    if (r.count === 0) return res.status(409).json({ error: "Cette prestation n'est pas programmée." });
    await notifyQuoteOwner(req.params.id, "Prestation terminée", "Merci de votre confiance.");
    res.json({ ok: true });
  }),
);

adminRouter.put(
  "/settings/quote-fee",
  wrap(async (req, res) => {
    const { feePi } = z.object({ feePi: z.coerce.number().positive().max(1_000_000) }).parse(req.body);
    await prisma.appSetting.upsert({
      where: { key: FEE_KEY },
      update: { value: String(feePi) },
      create: { key: FEE_KEY, value: String(feePi) },
    });
    res.json({ feePi });
  }),
);
