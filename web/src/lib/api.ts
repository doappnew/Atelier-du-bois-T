import { API_URL } from "./pi";

export interface ProductImage {
  id: string;
  url: string;
}
export interface Category {
  id: string;
  name: string;
  slug: string;
}
export type Availability = "AVAILABLE" | "OUT_OF_STOCK" | "MADE_TO_ORDER" | "ON_QUOTE";
export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  pricePi: string | null;
  availability: Availability;
  stock: number | null;
  dimensions: string | null;
  woodType: string | null;
  finish: string | null;
  popular: boolean;
  images: ProductImage[];
  category: Category;
}

export const availabilityLabel: Record<Availability, string> = {
  AVAILABLE: "Disponible",
  OUT_OF_STOCK: "En rupture de stock",
  MADE_TO_ORDER: "Fabriqué sur commande",
  ON_QUOTE: "Sur devis",
};

export async function api<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`);
  if (!res.ok) throw new Error(res.status === 404 ? "Introuvable" : "Erreur de chargement");
  return (await res.json()) as T;
}

// Un produit sans prix s'affiche « Sur devis » : on n'invente jamais de prix.
export const hasPrice = (p: Product) => p.pricePi !== null && p.availability !== "ON_QUOTE";
export const priceLabel = (p: Product) => (hasPrice(p) ? `${Number(p.pricePi)} π` : "Sur devis");
