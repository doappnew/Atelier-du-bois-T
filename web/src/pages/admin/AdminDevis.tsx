import { useCallback, useEffect, useState } from "react";
import { apiAuth, quoteStatusLabel, type Quote } from "../../lib/api";
import { useAuth } from "../../lib/auth";

type AdminQuote = Quote & { phone: string; dimensions: string | null; woodType: string | null; user?: { username: string } };

export default function AdminDevis() {
  const { token } = useAuth();
  const [quotes, setQuotes] = useState<AdminQuote[]>([]);
  const [error, setError] = useState("");
  const [amount, setAmount] = useState<Record<string, string>>({});
  const [details, setDetails] = useState<Record<string, string>>({});
  const [date, setDate] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    if (token) apiAuth<AdminQuote[]>("/api/admin/quotes", token).then(setQuotes).catch((e: Error) => setError(e.message));
  }, [token]);
  useEffect(load, [load]);

  async function act(path: string, body?: object) {
    if (!token) return;
    setError("");
    try {
      await apiAuth(path, token, { method: "POST", body: body ? JSON.stringify(body) : undefined });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    }
  }

  const field = "mt-1 w-full rounded-lg border border-pierre-300 bg-white px-3 py-2 text-sm";

  return (
    <div className="pb-6">
      <h1 className="font-titre text-2xl">Demandes de devis</h1>
      <p className="mt-1 text-xs text-vert-500">Seules les demandes dont les frais de devis sont payés peuvent recevoir un devis.</p>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {quotes.length === 0 && <p className="mt-3 text-sm text-vert-500">Aucune demande pour l'instant.</p>}
      <ul className="mt-3 space-y-3">
        {quotes.map((q) => (
          <li key={q.id} className="rounded-xl border border-pierre-300 bg-white p-4 text-sm">
            <p className="font-medium">{q.product?.name ?? q.furnitureType}</p>
            <p className="text-piVert">{quoteStatusLabel[q.status]}</p>
            <p className="mt-2">Client : {q.customerName} ({q.user?.username}) · {q.phone}</p>
            {q.dimensions && <p>Dimensions : {q.dimensions}</p>}
            {q.woodType && <p>Bois : {q.woodType}</p>}
            <p className="mt-1 whitespace-pre-line text-vert-700">{q.description}</p>

            {q.status === "SUBMITTED" && (
              <div className="mt-3 space-y-2">
                <label className="block">Montant du devis (π)
                  <input type="number" step="any" min="0" value={amount[q.id] ?? ""} onChange={(e) => setAmount({ ...amount, [q.id]: e.target.value })} className={field} />
                </label>
                <label className="block">Détail du devis
                  <textarea rows={3} value={details[q.id] ?? ""} onChange={(e) => setDetails({ ...details, [q.id]: e.target.value })} className={field} />
                </label>
                <button onClick={() => act(`/api/admin/quotes/${q.id}/send`, { amountPi: Number(amount[q.id]), details: details[q.id] })}
                  className="w-full rounded-lg bg-vert-700 px-4 py-2 text-ivoire">Envoyer le devis au client</button>
              </div>
            )}
            {q.status === "QUOTE_SENT" && <p className="mt-2">Devis envoyé : {Number(q.quoteAmountPi)} π. En attente du client.</p>}
            {q.status === "PAID" && (
              <div className="mt-3 flex gap-2">
                <input type="date" value={date[q.id] ?? ""} onChange={(e) => setDate({ ...date, [q.id]: e.target.value })} className={field} />
                <button onClick={() => act(`/api/admin/quotes/${q.id}/schedule`, { date: date[q.id] })}
                  className="rounded-lg bg-piVert px-4 text-white">Programmer</button>
              </div>
            )}
            {q.status === "SCHEDULED" && (
              <div className="mt-3">
                <p>Prévue le {q.scheduledFor && new Date(q.scheduledFor).toLocaleDateString("fr-FR")}</p>
                <button onClick={() => act(`/api/admin/quotes/${q.id}/complete`)} className="mt-2 rounded-lg border border-vert-500 px-4 py-2">Marquer terminée</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
