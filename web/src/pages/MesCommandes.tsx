import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiAuth, formatPi, openDocument, orderStatusLabel, type MyOrder } from "../lib/api";
import { useAuth } from "../lib/auth";

export default function MesCommandes() {
  const { token } = useAuth();
  const [orders, setOrders] = useState<MyOrder[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (token) apiAuth<MyOrder[]>("/api/orders/mine", token).then(setOrders).catch((e: Error) => setError(e.message));
  }, [token]);

  if (!token)
    return (
      <main className="mx-auto max-w-xl px-4 pt-6">
        <h1 className="font-titre text-2xl">Mes commandes</h1>
        <p className="mt-3 text-vert-500">Connectez-vous avec Pi (onglet Profil) pour voir vos commandes.</p>
      </main>
    );

  return (
    <main className="mx-auto max-w-xl px-4 pt-6">
      <h1 className="font-titre text-2xl">Mes commandes</h1>
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      {orders && orders.length === 0 && (
        <p className="mt-3 text-vert-500">
          Aucune commande payée. <Link to="/boutique" className="underline">Voir la boutique</Link>
        </p>
      )}
      <ul className="mt-4 space-y-3">
        {orders?.map((o) => (
          <li key={o.id} className="rounded-xl border border-pierre-300 bg-white p-4 text-sm">
            <p className="flex justify-between">
              <span className="font-medium">Commande du {o.paidAt ? new Date(o.paidAt).toLocaleDateString("fr-FR") : "-"}</span>
              <span className="text-piVert">{orderStatusLabel[o.status] ?? o.status}</span>
            </p>
            <ul className="mt-2 space-y-0.5">
              {o.items.map((i, k) => (
                <li key={k} className="flex justify-between">
                  <span>{i.name} × {i.quantity}</span>
                  <span>{formatPi(Number(i.unitPrice) * i.quantity)} π</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 flex justify-between border-t border-pierre-300 pt-2 font-titre text-vert-700">
              <span>Total</span>
              <span>{formatPi(o.totalPi)} π</span>
            </p>
            <p className="mt-1 text-xs text-vert-500">
              {o.deliveryMode === "PICKUP" ? "Retrait à l'atelier" : `Livraison : ${o.deliveryAddress ?? ""}, ${o.deliveryCity ?? ""}`}
            </p>
            {o.payments[0] && (
              <button
                onClick={() => openDocument(token, "receipt", o.payments[0].id).catch((e: Error) => setError(e.message))}
                className="mt-3 w-full rounded-lg border border-vert-700 px-3 py-2 text-vert-700"
              >
                Télécharger le reçu (PDF)
              </button>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
