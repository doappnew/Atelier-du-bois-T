import express, { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { requireAdmin } from "./auth.js";
import { prisma } from "./db.js";

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

// ---------- Photos : lecture publique ----------
export const mediaPublicRouter = Router();
mediaPublicRouter.get(
  "/media/:id",
  wrap(async (req, res) => {
    const m = await prisma.media.findUnique({ where: { id: req.params.id } });
    if (!m) return res.status(404).end();
    res.set("Content-Type", m.contentType);
    res.set("Cache-Control", "public, max-age=31536000, immutable");
    res.send(Buffer.from(m.data));
  }),
);

// Reconnaît le vrai type du fichier par ses premiers octets, sans croire le navigateur.
function sniffImage(b: Buffer): string | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "image/png";
  if (b.length > 12 && b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP")
    return "image/webp";
  return null;
}

// ---------- Administration ----------
export const adminRouter = Router();
adminRouter.use(requireAdmin);

adminRouter.post(
  "/media",
  express.raw({ type: ["image/*", "application/octet-stream"], limit: "3mb" }),
  wrap(async (req, res) => {
    const body = req.body as Buffer;
    const type = Buffer.isBuffer(body) ? sniffImage(body) : null;
    if (!type) return res.status(400).json({ error: "Image non valide (JPEG, PNG ou WebP, 3 Mo maximum)." });
    const m = await prisma.media.create({ data: { contentType: type, size: body.length, data: new Uint8Array(body) } });
    res.status(201).json({ url: `/api/media/${m.id}` });
  }),
);

adminRouter.get(
  "/stats",
  wrap(async (_req, res) => {
    const [products, quotesNew, quotesAll, orders] = await Promise.all([
      prisma.product.count({ where: { archived: false } }),
      prisma.quoteRequest.count({ where: { status: "SUBMITTED" } }),
      prisma.quoteRequest.count(),
      prisma.order.count(),
    ]);
    res.json({ products, quotesNew, quotesAll, orders });
  }),
);

// ----- Catégories -----
const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  imageUrl: z.string().max(300).nullish(),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "element";

async function uniqueSlug(base: string, exists: (slug: string) => Promise<boolean>) {
  let slug = base;
  for (let i = 2; await exists(slug); i++) slug = `${base}-${i}`;
  return slug;
}

adminRouter.get(
  "/categories",
  wrap(async (_req, res) => {
    res.json(await prisma.category.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: true } } } }));
  }),
);

adminRouter.post(
  "/categories",
  wrap(async (req, res) => {
    const d = categorySchema.parse(req.body);
    const slug = await uniqueSlug(slugify(d.name), async (s) => !!(await prisma.category.findUnique({ where: { slug: s } })));
    res.status(201).json(await prisma.category.create({ data: { ...d, slug, imageUrl: d.imageUrl ?? null } }));
  }),
);

adminRouter.put(
  "/categories/:id",
  wrap(async (req, res) => {
    const d = categorySchema.parse(req.body);
    res.json(await prisma.category.update({ where: { id: req.params.id }, data: { ...d, imageUrl: d.imageUrl ?? null } }));
  }),
);

adminRouter.delete(
  "/categories/:id",
  wrap(async (req, res) => {
    const used = await prisma.product.count({ where: { categoryId: req.params.id } });
    if (used > 0) return res.status(409).json({ error: "Cette catégorie contient des produits." });
    await prisma.category.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  }),
);

// ----- Produits -----
const imageUrl = z.string().regex(/^\/(api\/media\/[0-9a-f-]{36}|produits\/[a-z0-9-]+\/\d+\.jpg)$/);
const productSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(4000),
  categoryId: z.string().uuid(),
  pricePi: z.coerce.number().positive().max(1_000_000).nullish(),
  availability: z.enum(["AVAILABLE", "OUT_OF_STOCK", "MADE_TO_ORDER", "ON_QUOTE"]),
  stock: z.coerce.number().int().min(0).max(100000).nullish(),
  dimensions: z.string().trim().max(200).nullish(),
  woodType: z.string().trim().max(100).nullish(),
  finish: z.string().trim().max(100).nullish(),
  published: z.boolean(),
  archived: z.boolean().default(false),
  popular: z.boolean().default(false),
  forShop: z.boolean(),
  forService: z.boolean(),
  images: z.array(imageUrl).max(10),
});

const productInclude = { images: { orderBy: { sortOrder: "asc" as const } }, category: true };

adminRouter.get(
  "/products",
  wrap(async (_req, res) => {
    res.json(await prisma.product.findMany({ include: productInclude, orderBy: { createdAt: "desc" } }));
  }),
);

function productData(d: z.infer<typeof productSchema>) {
  const { images: _images, pricePi, stock, dimensions, woodType, finish, ...rest } = d;
  return {
    ...rest,
    pricePi: pricePi ?? null,
    stock: stock ?? null,
    dimensions: dimensions || null,
    woodType: woodType || null,
    finish: finish || null,
  };
}

adminRouter.post(
  "/products",
  wrap(async (req, res) => {
    const d = productSchema.parse(req.body);
    const slug = await uniqueSlug(slugify(d.name), async (s) => !!(await prisma.product.findUnique({ where: { slug: s } })));
    const p = await prisma.product.create({
      data: { ...productData(d), slug, images: { create: d.images.map((url, i) => ({ url, sortOrder: i })) } },
      include: productInclude,
    });
    res.status(201).json(p);
  }),
);

adminRouter.put(
  "/products/:id",
  wrap(async (req, res) => {
    const d = productSchema.parse(req.body);
    const p = await prisma.$transaction(async (tx) => {
      await tx.productImage.deleteMany({ where: { productId: req.params.id } });
      return tx.product.update({
        where: { id: req.params.id },
        data: { ...productData(d), images: { create: d.images.map((url, i) => ({ url, sortOrder: i })) } },
        include: productInclude,
      });
    });
    res.json(p);
  }),
);

// Archiver plutôt que supprimer : les commandes passées gardent leur produit.
adminRouter.post(
  "/products/:id/archive",
  wrap(async (req, res) => {
    await prisma.product.update({ where: { id: req.params.id }, data: { archived: true, published: false } });
    res.json({ ok: true });
  }),
);
