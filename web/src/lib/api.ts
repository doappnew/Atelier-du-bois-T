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
// Montants affichés à la française : 0,5 π
export const formatPi = (n: number | string) => Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 7 });
export const priceLabel = (p: Product) => (hasPrice(p) ? `${formatPi(p.pricePi as string)} π` : "Sur devis");

export async function apiAuth<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? "Erreur");
  return body as T;
}

export type QuoteStatus =
  | "AWAITING_FEE"
  | "SUBMITTED"
  | "QUOTE_SENT"
  | "REFUSED"
  | "PAID"
  | "SCHEDULED"
  | "COMPLETED"
  | "CANCELLED";

export interface QuoteLine {
  designation: string;
  detail?: string;
  quantity: number;
  unitPricePi: number;
}
export interface Delivery {
  mode: "DELIVERY" | "PICKUP";
  fullName: string;
  phone: string;
  city: string;
  address: string;
  note: string;
  lat?: number;
  lng?: number;
}
export interface Quote {
  id: string;
  quoteNumber: string | null;
  quoteLines: QuoteLine[] | null;
  quoteDelayDays: number | null;
  quoteValidUntil: string | null;
  quoteWood: string | null;
  quoteFinish: string | null;
  quoteDimensions: string | null;
  quoteWarranty: string | null;
  quoteNotes: string | null;
  deliveryCity: string | null;
  deliveryAddress: string | null;
  payments: { id: string; kind: "QUOTE_FEE" | "QUOTE_SERVICE"; amount: string; completedAt: string | null }[];
  customerName: string;
  furnitureType: string;
  description: string;
  status: QuoteStatus;
  feePi: string;
  quoteAmountPi: string | null;
  quoteDetails: string | null;
  scheduledFor: string | null;
  createdAt: string;
  product: { name: string; slug: string } | null;
}

export const quoteStatusLabel: Record<QuoteStatus, string> = {
  AWAITING_FEE: "Frais de devis à payer",
  SUBMITTED: "Demande envoyée, en attente du devis",
  QUOTE_SENT: "Devis reçu",
  REFUSED: "Devis refusé",
  PAID: "Devis accepté et payé, en attente de programmation",
  SCHEDULED: "Prestation programmée",
  COMPLETED: "Prestation terminée",
  CANCELLED: "Annulé",
};

export interface Me {
  id: string;
  username: string;
  isAdmin: boolean;
}
export interface Notif {
  id: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

// Envoie une photo (déjà réduite) à l'administration. Renvoie son adresse.
export async function uploadImage(token: string, blob: Blob): Promise<string> {
  const res = await fetch(`${API_URL}/api/admin/media`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": blob.type || "image/jpeg" },
    body: blob,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? "Envoi de la photo impossible");
  return (body as { url: string }).url;
}

// Télécharge un PDF : le serveur crée d'abord un lien signé valable 5 minutes.
export async function openDocument(token: string, kind: "quote" | "receipt", id: string) {
  const { url } = await apiAuth<{ url: string }>("/api/documents/link", token, {
    method: "POST",
    body: JSON.stringify({ kind, id }),
  });
  const a = document.createElement("a");
  a.href = `${API_URL}${url}`;
  a.download = "";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export interface OrderItem {
  name: string;
  quantity: number;
  unitPrice: string;
}
export interface MyOrder {
  id: string;
  status: string;
  totalPi: string;
  paidAt: string | null;
  deliveryMode: "DELIVERY" | "PICKUP";
  deliveryCity: string | null;
  deliveryAddress: string | null;
  items: OrderItem[];
  payments: { id: string }[];
}
export const orderStatusLabel: Record<string, string> = {
  PAID: "Payée",
  IN_PRODUCTION: "En préparation",
  READY: "Prête",
  SHIPPED: "En livraison",
  DELIVERED: "Livrée",
  CANCELLED: "Annulée",
};
