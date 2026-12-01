import { useCallback, useEffect, useState } from "react";
import { apiAuth, formatPi, openDocument, orderStatusLabel, type MyOrder } from "../../lib/api";
import { useAuth } from "../../lib/auth";

type AdminOrder = MyOrder & {
  deliveryName: string | null;
  deliveryPhone: string | null;
  deliveryNote: string | null;
  deliveryLat: number | null;
  deliveryLng: number | null;
  user: { username: string };
};

const NEXT_LABEL: Record<string, string> = {
  PAID: "Passer en préparation",
  IN_PRODUCTION: "Marquer prête",
  READY: "Marquer en livraison",
  SHIPPED: "Marquer livrée",
};

export default function AdminCommandes() {
  const { token } = useAuth();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (token) apiAuth<AdminOrder[]>("/api/admin/orders", token).then(setOrders).catch((e: Error) => setError(e.message));
  }, [token]);
  useEffect(load, [load]);

  async function advance(o: AdminOrder) {
    if (!token) return;
    setError("");
    try {
      await apiAuth(`/api/admin/orders/${o.id}/advance`, token, { method: "POST", body: JSON.stringify({ from: o.status }) });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    }
  }

  return (
    <div className="pb-6">
      <h1 className="font-titre text-2xl">Commandes payées</h1>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {orders.length === 0 && <p className="mt-3 text-sm text-vert-500">Aucune commande payée pour l'instant.</p>}
      <ul className="mt-3 space-y-3">
        {orders.map((o) => (
          <li key={o.id} className="rounded-xl border border-pierre-300 bg-white p-4 text-sm">
            <p className="flex justify-between">
              <span className="font-medium">{o.user.username} · {o.paidAt ? new Date(o.paidAt).toLocaleDateString("fr-FR") : ""}</span>
              <span className="text-piVert">{orderStatusLabel[o.status] ?? o.status}</span>
            </p>
            <ul className="mt-2">
              {o.items.map((i, k) => (
                <li key={k} className="flex justify-between"><span>{i.name} × {i.quantity}</span><span>{formatPi(Number(i.unitPrice) * i.quantity)} π</span></li>
              ))}
            </ul>
            <p className="mt-1 flex justify-between font-titre text-vert-700"><span>Total</span><span>{formatPi(o.totalPi)} π</span></p>
            <div className="mt-2 rounded-lg bg-pierre-100 p-2 text-xs">
              <p className="font-medium">{o.deliveryMode === "PICKUP" ? "Retrait à l'atelier" : "Livraison"}</p>
              <p>{o.deliveryName} · {o.deliveryPhone}</p>
              {o.deliveryMode === "DELIVERY" && <p>{o.deliveryAddress}, {o.deliveryCity}</p>}
              {o.deliveryNote && <p>{o.deliveryNote}</p>}
              {o.deliveryLat != null && (
                <a className="underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${o.deliveryLat},${o.deliveryLng}`}>
                  Voir la position sur la carte
                </a>
              )}
            </div>
            {NEXT_LABEL[o.status] && (
              <button onClick={() => advance(o)} className="mt-3 w-full rounded-lg bg-vert-700 px-4 py-2 text-ivoire">{NEXT_LABEL[o.status]}</button>
            )}
            {o.payments[0] && token && (
              <button onClick={() => openDocument(token, "receipt", o.payments[0].id).catch((e: Error) => setError(e.message))}
                className="mt-2 w-full rounded-lg border border-vert-700 px-3 py-2 text-vert-700">Télécharger le reçu (PDF)</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
