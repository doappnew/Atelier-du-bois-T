import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Product } from "./api";

// Le panier ne garde que l'identifiant et la quantité. Les prix et le total
// sont toujours recalculés par le serveur avant le paiement.
export interface CartLine {
  product: Product;
  quantity: number;
}

interface CartValue {
  lines: CartLine[];
  count: number;
  add: (p: Product, qty?: number) => void;
  setQuantity: (id: string, qty: number) => void;
  remove: (id: string) => void;
  clear: () => void;
  totalPi: number;
}

const KEY = "atelier-du-bois-panier";
const Ctx = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? "[]") as CartLine[];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      /* stockage indisponible : le panier reste en mémoire */
    }
  }, [lines]);

  const value = useMemo<CartValue>(
    () => ({
      lines,
      count: lines.reduce((n, l) => n + l.quantity, 0),
      add: (product, qty = 1) =>
        setLines((cur) => {
          const found = cur.find((l) => l.product.id === product.id);
          if (found)
            return cur.map((l) =>
              l.product.id === product.id ? { ...l, quantity: Math.min(99, l.quantity + qty) } : l,
            );
          return [...cur, { product, quantity: qty }];
        }),
      setQuantity: (id, qty) =>
        setLines((cur) =>
          cur.map((l) => (l.product.id === id ? { ...l, quantity: Math.max(1, Math.min(99, qty)) } : l)),
        ),
      remove: (id) => setLines((cur) => cur.filter((l) => l.product.id !== id)),
      clear: () => setLines([]),
      totalPi: lines.reduce((s, l) => s + Number(l.product.pricePi ?? 0) * l.quantity, 0),
    }),
    [lines],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCart hors CartProvider");
  return v;
}
