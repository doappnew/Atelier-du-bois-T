import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import DeliveryForm, { deliveryError, deliveryPayload, emptyDelivery, saveDelivery } from "../components/DeliveryForm";
import { apiAuth, formatPi, openDocument, quoteStatusLabel, type Delivery, type Quote } from "../lib/api";
import { useAuth } from "../lib/auth";
import { payWithPi } from "../lib/pay";
import { PI_NETWORK_LABEL } from "../lib/pi";

export default function MesDevis() {
  const { token, login } = useAuth();
  const [params] = useSearchParams();
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [error, setError] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<Delivery>(emptyDelivery);

  const load = useCallback(() => {
    if (!token) return;
    apiAuth<Quote[]>("/api/quotes/mine", token)
      .then(setQuotes)
      .catch((e: Error) => setError(e.message));
  }, [token]);

  useEffect(load, [load]);

  async function pay(q: Quote, kind: "QUOTE_FEE" | "QUOTE_SERVICE") {
    if (!token) return;
    setError("");
    setOkMsg("");
    if (kind === "QUOTE_SERVICE") {
      const problem = deliveryError(delivery);
      if (problem) return setError(problem);
      saveDelivery(delivery);
    }
    setBusyId(q.id);
    try {
      await payWithPi(
        token,
        kind === "QUOTE_FEE"
          ? { kind, quoteId: q.id }
          : { kind, quoteId: q.id, delivery: deliveryPayload(delivery) as Delivery },
      );
      setOkMsg("Paiement confirmé. Merci ! Vous pouvez télécharger votre reçu ci-dessous.");
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Le paiement a échoué.");
    } finally {
      setBusyId(null);
    }
  }

  async function refuse(id: string) {
    if (!token || !window.confirm("Refuser ce devis ?")) return;
    try {
      await apiAuth(`/api/quotes/${id}/refuse`, token, { method: "POST" });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    }
  }

  const download = (kind: "quote" | "receipt", id: string) => {
    if (token) openDocument(token, kind, id).catch((e: Error) => setError(e.message));
  };

  if (!token)
    return (
      <main className="mx-auto max-w-xl px-4 pt-6">
        <h1 className="font-titre text-2xl">Mes devis</h1>
        <p className="mt-3 text-vert-500">Connectez-vous avec Pi pour suivre vos demandes de devis.</p>
        <button
          onClick={() => login().catch((e: unknown) => setError(e instanceof Error ? e.message : "Connexion impossible."))}
          className="mt-4 rounded-lg bg-vert-700 px-5 py-3 text-ivoire"
        >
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
      {okMsg && <p className="mt-3 rounded-xl bg-pierre-100 p-3 text-sm text-vert-700">{okMsg}</p>}
      {quotes && quotes.length === 0 && (
        <p className="mt-3 text-vert-500">
          Aucune demande. <Link to="/" className="underline">Voir nos prestations</Link>
        </p>
      )}
      <ul className="mt-4 space-y-3">
        {quotes?.map((q) => {
          const expired = !!q.quoteValidUntil && new Date(q.quoteValidUntil).getTime() < Date.now();
          return (
            <li key={q.id} className="rounded-xl border border-pierre-300 bg-white p-4 text-sm">
              <p className="font-medium">{q.product?.name ?? q.furnitureType}</p>
              <p className="mt-1 text-piVert">{quoteStatusLabel[q.status]}</p>

              {q.status === "AWAITING_FEE" && (
                <>
                  <button
                    onClick={() => pay(q, "QUOTE_FEE")}
                    disabled={busyId === q.id}
                    className="mt-3 w-full rounded-lg bg-piVert px-4 py-2 text-white disabled:opacity-60"
                  >
                    {busyId === q.id ? "Paiement en cours…" : `Payer les frais de devis (${formatPi(q.feePi)} π)`}
                  </button>
                  <p className="mt-1 text-center text-xs text-vert-500">{PI_NETWORK_LABEL}</p>
                </>
              )}

              {q.quoteNumber && q.quoteLines && ["QUOTE_SENT", "PAID", "SCHEDULED", "COMPLETED"].includes(q.status) && (
                <div className="mt-3 rounded-lg bg-pierre-100 p-3">
                  <p className="font-medium">Devis {q.quoteNumber}</p>
                  <ul className="mt-2 space-y-1">
                    {q.quoteLines.map((l, i) => (
                      <li key={i} className="flex justify-between gap-2">
                        <span>
                          {l.designation}
                          {l.quantity !== 1 && ` × ${l.quantity}`}
                          {l.detail && <span className="block text-xs text-vert-500">{l.detail}</span>}
                        </span>
                        <span className="whitespace-nowrap">{formatPi(l.quantity * l.unitPricePi)} π</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 flex justify-between border-t border-pierre-300 pt-2 font-titre text-lg text-vert-700">
                    <span>Total</span>
                    <span>{formatPi(q.quoteAmountPi ?? 0)} π</span>
                  </p>
                  <div className="mt-2 space-y-0.5 text-xs text-vert-700">
                    {q.quoteDimensions && <p>Dimensions : {q.quoteDimensions}</p>}
                    {q.quoteWood && <p>Bois : {q.quoteWood}</p>}
                    {q.quoteFinish && <p>Finition : {q.quoteFinish}</p>}
                    {q.quoteDelayDays && <p>Délai de fabrication : {q.quoteDelayDays} jours après paiement</p>}
                    {q.quoteValidUntil && (
                      <p className={expired ? "font-medium text-red-700" : ""}>
                        {expired ? "Devis expiré le " : "Valable jusqu'au "}
                        {new Date(q.quoteValidUntil).toLocaleDateString("fr-FR")}
                      </p>
                    )}
                    {q.quoteWarranty && <p>{q.quoteWarranty}</p>}
                    {q.quoteNotes && <p>Remarques : {q.quoteNotes}</p>}
                  </div>
                  <button onClick={() => download("quote", q.id)} className="mt-3 w-full rounded-lg border border-vert-700 px-3 py-2 text-vert-700">
                    Télécharger le devis (PDF)
                  </button>
                </div>
              )}

              {q.status === "QUOTE_SENT" && !expired && (
                <div className="mt-3">
                  <DeliveryForm value={delivery} onChange={setDelivery} />
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => pay(q, "QUOTE_SERVICE")}
                      disabled={busyId === q.id}
                      className="flex-1 rounded-lg bg-piVert px-4 py-2 text-white disabled:opacity-60"
                    >
                      {busyId === q.id ? "Paiement…" : `Payer ${formatPi(q.quoteAmountPi ?? 0)} π`}
                    </button>
                    <button onClick={() => refuse(q.id)} className="flex-1 rounded-lg border border-vert-500 px-4 py-2">
                      Refuser
                    </button>
                  </div>
                  <p className="mt-1 text-center text-xs text-vert-500">{PI_NETWORK_LABEL}</p>
                </div>
              )}
              {q.status === "QUOTE_SENT" && expired && (
                <p className="mt-3 text-red-700">Ce devis n'est plus valable. Faites une nouvelle demande.</p>
              )}

              {q.status === "SCHEDULED" && q.scheduledFor && (
                <p className="mt-2">Prévue le {new Date(q.scheduledFor).toLocaleDateString("fr-FR")}.</p>
              )}
              {["PAID", "SCHEDULED", "COMPLETED"].includes(q.status) && q.deliveryAddress && (
                <p className="mt-2 text-xs text-vert-500">
                  Livraison : {q.deliveryAddress}, {q.deliveryCity}
                </p>
              )}

              {q.payments?.map((p) => (
                <button
                  key={p.id}
                  onClick={() => download("receipt", p.id)}
                  className="mt-2 block w-full rounded-lg border border-pierre-300 px-3 py-2 text-vert-700"
                >
                  Télécharger le reçu — {p.kind === "QUOTE_FEE" ? "frais de devis" : "prestation"} ({formatPi(p.amount)} π)
                </button>
              ))}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
