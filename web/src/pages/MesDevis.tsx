import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiAuth, quoteStatusLabel, type Quote } from "../lib/api";
import { useAuth } from "../lib/auth";

export default function MesDevis() {
  const { token, login } = useAuth();
  const [params] = useSearchParams();
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (!token) return;
    apiAuth<Quote[]>("/api/quotes/mine", token)
      .then(setQuotes)
      .catch((e: Error) => setError(e.message));
  }, [token]);

  useEffect(load, [load]);

  async function refuse(id: string) {
    if (!token || !window.confirm("Refuser ce devis ?")) return;
    try {
      await apiAuth(`/api/quotes/${id}/refuse`, token, { method: "POST" });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    }
  }

  if (!token)
    return (
      <main className="mx-auto max-w-xl px-4 pt-6">
        <h1 className="font-titre text-2xl">Mes devis</h1>
        <p className="mt-3 text-vert-500">Connectez-vous avec Pi pour suivre vos demandes de devis.</p>
        <button onClick={() => login().catch(() => setError("Ouvrez l'application dans Pi Browser."))}
          className="mt-4 rounded-lg bg-vert-700 px-5 py-3 text-ivoire">
          Se connecter avec Pi
        </button>
        {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      </main>
    );

  return (
    <main className="mx-auto max-w-xl px-4 pt-6">
      <h1 className="font-titre text-2xl">Mes devis</h1>
      {params.get("nouveau") && (
        <p className="mt-3 rounded-xl bg-pierre-100 p-3 text-sm">
          Votre demande est enregistrée. Elle sera étudiée par le menuisier dès que les frais de devis seront payés.
        </p>
      )}
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      {quotes && quotes.length === 0 && (
        <p className="mt-3 text-vert-500">
          Aucune demande. <Link to="/" className="underline">Voir nos prestations</Link>
        </p>
      )}
      <ul className="mt-4 space-y-3">
        {quotes?.map((q) => (
          <li key={q.id} className="rounded-xl border border-pierre-300 bg-white p-4 text-sm">
            <p className="font-medium">{q.product?.name ?? q.furnitureType}</p>
            <p className="mt-1 text-piVert">{quoteStatusLabel[q.status]}</p>

            {q.status === "AWAITING_FEE" && (
              <button disabled className="mt-3 w-full rounded-lg bg-piVert px-4 py-2 text-white opacity-50">
                Payer les frais de devis ({Number(q.feePi)} π) — bientôt
              </button>
            )}

            {q.status === "QUOTE_SENT" && (
              <div className="mt-3">
                <p className="font-titre text-xl text-vert-700">{Number(q.quoteAmountPi)} π</p>
                <p className="mt-1 whitespace-pre-line text-vert-700">{q.quoteDetails}</p>
                <div className="mt-3 flex gap-2">
                  <button disabled className="flex-1 rounded-lg bg-piVert px-4 py-2 text-white opacity-50">
                    Payer — bientôt
                  </button>
                  <button onClick={() => refuse(q.id)} className="flex-1 rounded-lg border border-vert-500 px-4 py-2">
                    Refuser
                  </button>
                </div>
              </div>
            )}

            {q.status === "SCHEDULED" && q.scheduledFor && (
              <p className="mt-2">Prévue le {new Date(q.scheduledFor).toLocaleDateString("fr-FR")}.</p>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
