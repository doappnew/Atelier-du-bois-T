import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiAuth } from "../../lib/api";
import { useAuth } from "../../lib/auth";

export default function AdminHome() {
  const { token } = useAuth();
  const [s, setS] = useState<{ products: number; quotesNew: number; quotesAll: number; orders: number } | null>(null);
  useEffect(() => {
    if (token) apiAuth<typeof s>("/api/admin/stats", token).then(setS).catch(() => {});
  }, [token]);
  const tiles: [string, number | undefined][] = [
    ["Produits", s?.products],
    ["Devis à traiter", s?.quotesNew],
    ["Demandes de devis", s?.quotesAll],
    ["Commandes", s?.orders],
  ];
  return (
    <div>
      <h1 className="font-titre text-2xl">Administration</h1>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {tiles.map(([label, n]) => (
          <div key={label} className="rounded-xl border border-pierre-300 bg-white p-4">
            <p className="font-titre text-3xl text-vert-700">{n ?? "…"}</p>
            <p className="text-sm text-vert-500">{label}</p>
          </div>
        ))}
      </div>
      <Link to="/admin/tests" className="mt-3 block rounded-xl border border-pierre-300 bg-white p-4 text-sm">
        Tests Testnet : pionniers, paiements de test, clôture →
      </Link>
    </div>
  );
}
