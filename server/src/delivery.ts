import { z } from "zod";

// Adresse de livraison saisie par le client (commande ou devis accepté).
export const deliverySchema = z
  .object({
    mode: z.enum(["DELIVERY", "PICKUP"]),
    fullName: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(6).max(30),
    city: z.string().trim().max(100).optional(),
    address: z.string().trim().max(300).optional(),
    note: z.string().trim().max(300).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.mode !== "DELIVERY") return;
    if (!d.city || d.city.length < 2) ctx.addIssue({ code: "custom", path: ["city"], message: "Ville requise" });
    if (!d.address || d.address.length < 5) ctx.addIssue({ code: "custom", path: ["address"], message: "Adresse requise" });
  });

export type Delivery = z.infer<typeof deliverySchema>;

export const deliveryColumns = (d: Delivery) => ({
  deliveryName: d.fullName,
  deliveryPhone: d.phone,
  deliveryCity: d.city ?? null,
  deliveryAddress: d.address ?? null,
  deliveryNote: d.note ?? null,
  deliveryLat: d.lat ?? null,
  deliveryLng: d.lng ?? null,
});
