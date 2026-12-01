import { useCallback, useEffect, useState } from "react";
import { apiAuth, formatPi } from "../../lib/api";
import { useAuth } from "../../lib/auth";

interface TestsInfo {
  max: number;
  served: number;
  taken: number;
  closed: boolean;
  paymentTests: number;
  receptionConfigured: boolean;
  pioneers: { username: string; status: string; amount: number; createdAt: string }[];
}
const STATUS: Record<string, string> = { PENDING: "En cours", COMPLETED: "Reçu", FAILED: "Échec" };

export default function AdminTests() {
  const { token } = useAuth();
  const [info, setInfo] = useState<TestsInfo | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (token) apiAuth<TestsInfo>("/api/admin/testnet", token).then(setInfo).catch((e: Error) => setError(e.message));
  }, [token]);
  useEffect(load, [load]);

  async function close() {
    if (!token) return;
    if (!window.confirm("Clôturer les tests ? Tous les boutons et messages de test disparaîtront pour tout le monde.")) return;
    try {
      await apiAuth("/api/admin/testnet/close", token, { method: "POST", body: "{}" });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    }
  }

  return (
    <div className="pb-6">
      <h1 className="font-titre text-2xl">Tests Testnet</h1>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {info && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-pierre-300 bg-white p-4">
              <p className="font-titre text-3xl text-vert-700">{info.served} / {info.max}</p>
              <p className="text-sm text-vert-500">Pionniers servis</p>
            </div>
            <div className="rounded-xl border border-pierre-300 bg-white p-4">
              <p className="font-titre text-3xl text-vert-700">{info.paymentTests}</p>
              <p className="text-sm text-vert-500">Paiements de test réussis</p>
            </div>
          </div>
          {!info.receptionConfigured && (
            <p className="mt-3 rounded-xl bg-pierre-100 p-3 text-sm">
              Le test de réception est désactivé : renseignez <code>TESTNET_PAYOUT=1</code> et <code>PI_WALLET_SEED</code> dans Render.
            </p>
          )}
          <h2 className="mt-5 font-titre text-lg">Pionniers</h2>
          {info.pioneers.length === 0 && <p className="mt-2 text-sm text-vert-500">Aucun envoi pour l'instant.</p>}
          <ul className="mt-2 space-y-2">
            {info.pioneers.map((p, i) => (
              <li key={i} className="flex justify-between rounded-xl border border-pierre-300 bg-white p-3 text-sm">
                <span>
                  {p.username}
                  <span className="block text-xs text-vert-500">{new Date(p.createdAt).toLocaleString("fr-FR")} · {formatPi(p.amount)} π</span>
                </span>
                <span className={p.status === "FAILED" ? "text-red-700" : "text-piVert"}>{STATUS[p.status] ?? p.status}</span>
              </li>
            ))}
          </ul>
          {info.closed ? (
            <p className="mt-5 rounded-xl bg-pierre-100 p-3 text-sm font-medium">Les tests sont clôturés.</p>
          ) : (
            <button onClick={close} className="mt-5 w-full rounded-lg border border-red-700 px-4 py-3 text-red-700">
              Clôturer les tests
            </button>
          )}
        </>
      )}
    </div>
  );
}
