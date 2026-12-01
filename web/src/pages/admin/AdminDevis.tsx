import { useCallback, useEffect, useState } from "react";
import { apiAuth, formatPi, openDocument, quoteStatusLabel, type Quote } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { MODELES, modeleSuggere } from "../../lib/devisModeles";

type AdminQuote = Quote & {
  phone: string;
  dimensions: string | null;
  woodType: string | null;
  deliveryName: string | null;
  deliveryPhone: string | null;
  deliveryNote: string | null;
  deliveryLat: number | null;
  deliveryLng: number | null;
  user?: { username: string };
};

interface FormLine {
  designation: string;
  detail: string;
  quantity: string;
  unit: string;
}
interface Draft {
  lines: FormLine[];
  woodType: string;
  finish: string;
  dimensions: string;
  delayDays: string;
  validityDays: string;
  warranty: string;
  notes: string;
}

const lineTotal = (l: FormLine) => (Number(l.quantity) || 0) * (Number(l.unit) || 0);
const draftTotal = (d: Draft) => d.lines.reduce((s, l) => s + lineTotal(l), 0);

function newDraft(q: AdminQuote): Draft {
  const m = modeleSuggere(`${q.product?.name ?? ""} ${q.furnitureType}`);
  return {
    lines: m.lignes.map((l) => ({ designation: l.designation, detail: l.detail ?? "", quantity: String(l.quantity), unit: "" })),
    woodType: q.woodType ?? "",
    finish: "",
    dimensions: q.dimensions ?? "",
    delayDays: "30",
    validityDays: "15",
    warranty: "Garantie de 12 mois sur la fabrication (hors usure normale et mauvais usage).",
    notes: "",
  };
}

export default function AdminDevis() {
  const { token } = useAuth();
  const [quotes, setQuotes] = useState<AdminQuote[]>([]);
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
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

  const draftOf = (q: AdminQuote) => drafts[q.id] ?? newDraft(q);
  const setDraft = (q: AdminQuote, d: Draft) => setDrafts({ ...drafts, [q.id]: d });

  function send(q: AdminQuote) {
    const d = draftOf(q);
    const lines = d.lines
      .filter((l) => l.designation.trim() && Number(l.quantity) > 0)
      .map((l) => ({
        designation: l.designation.trim(),
        detail: l.detail.trim() || undefined,
        quantity: Number(l.quantity),
        unitPricePi: Number(l.unit) || 0,
      }));
    if (lines.length === 0) return setError("Ajoutez au moins une ligne au devis.");
    if (draftTotal(d) <= 0) return setError("Renseignez les prix : le total doit être supérieur à 0.");
    void act(`/api/admin/quotes/${q.id}/send`, {
      lines,
      woodType: d.woodType.trim() || undefined,
      finish: d.finish.trim() || undefined,
      dimensions: d.dimensions.trim() || undefined,
      delayDays: Number(d.delayDays) || 30,
      validityDays: Number(d.validityDays) || 15,
      warranty: d.warranty.trim() || undefined,
      notes: d.notes.trim() || undefined,
    });
  }

  const field = "mt-1 w-full rounded-lg border border-pierre-300 bg-white px-3 py-2 text-sm";
  const small = "w-full rounded-lg border border-pierre-300 bg-white px-2 py-1.5 text-sm";

  return (
    <div className="pb-6">
      <h1 className="font-titre text-2xl">Demandes de devis</h1>
      <p className="mt-1 text-xs text-vert-500">Seules les demandes dont les frais de devis sont payés peuvent recevoir un devis.</p>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {quotes.length === 0 && <p className="mt-3 text-sm text-vert-500">Aucune demande pour l'instant.</p>}
      <ul className="mt-3 space-y-3">
        {quotes.map((q) => {
          const d = draftOf(q);
          return (
            <li key={q.id} className="rounded-xl border border-pierre-300 bg-white p-4 text-sm">
              <p className="font-medium">{q.product?.name ?? q.furnitureType}</p>
              <p className="text-piVert">
                {quoteStatusLabel[q.status]}
                {q.quoteNumber && ` · ${q.quoteNumber}`}
              </p>
              <p className="mt-2">Client : {q.customerName} ({q.user?.username}) · {q.phone}</p>
              {q.dimensions && <p>Dimensions : {q.dimensions}</p>}
              {q.woodType && <p>Bois : {q.woodType}</p>}
              <p className="mt-1 whitespace-pre-line text-vert-700">{q.description}</p>

              {q.deliveryAddress && (
                <div className="mt-2 rounded-lg bg-pierre-100 p-2 text-xs">
                  <p className="font-medium">Livraison</p>
                  <p>{q.deliveryName} · {q.deliveryPhone}</p>
                  <p>{q.deliveryAddress}, {q.deliveryCity}</p>
                  {q.deliveryNote && <p>{q.deliveryNote}</p>}
                  {q.deliveryLat != null && (
                    <a className="underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${q.deliveryLat},${q.deliveryLng}`}>
                      Voir la position sur la carte
                    </a>
                  )}
                </div>
              )}

              {q.status === "SUBMITTED" && (
                <div className="mt-3 space-y-2 border-t border-pierre-300 pt-3">
                  <p className="font-titre text-base">Établir le devis</p>
                  <label className="block">
                    Modèle d'ouvrage
                    <select
                      className={field}
                      defaultValue=""
                      onChange={(e) => {
                        const m = MODELES.find((x) => x.nom === e.target.value);
                        if (m)
                          setDraft(q, {
                            ...d,
                            lines: m.lignes.map((l) => ({ designation: l.designation, detail: l.detail ?? "", quantity: String(l.quantity), unit: "" })),
                          });
                      }}
                    >
                      <option value="">Modèle proposé automatiquement (changer ici)</option>
                      {MODELES.map((m) => (
                        <option key={m.nom}>{m.nom}</option>
                      ))}
                    </select>
                  </label>

                  {d.lines.map((l, i) => (
                    <div key={i} className="rounded-lg border border-pierre-300 p-2">
                      <input placeholder="Désignation" value={l.designation} className={small}
                        onChange={(e) => setDraft(q, { ...d, lines: d.lines.map((x, k) => (k === i ? { ...x, designation: e.target.value } : x)) })} />
                      <input placeholder="Détail (facultatif)" value={l.detail} className={`${small} mt-1`}
                        onChange={(e) => setDraft(q, { ...d, lines: d.lines.map((x, k) => (k === i ? { ...x, detail: e.target.value } : x)) })} />
                      <div className="mt-1 flex items-center gap-2">
                        <input placeholder="Qté" type="number" min="0" step="any" value={l.quantity} className={`${small} w-16`}
                          onChange={(e) => setDraft(q, { ...d, lines: d.lines.map((x, k) => (k === i ? { ...x, quantity: e.target.value } : x)) })} />
                        <input placeholder="Prix unitaire (π)" type="number" min="0" step="any" value={l.unit} className={small}
                          onChange={(e) => setDraft(q, { ...d, lines: d.lines.map((x, k) => (k === i ? { ...x, unit: e.target.value } : x)) })} />
                        <span className="w-20 shrink-0 text-right text-xs">{formatPi(lineTotal(l))} π</span>
                        <button type="button" aria-label="Supprimer la ligne" className="px-1 text-lg text-red-700"
                          onClick={() => setDraft(q, { ...d, lines: d.lines.filter((_, k) => k !== i) })}>×</button>
                      </div>
                    </div>
                  ))}
                  <button type="button" className="w-full rounded-lg border border-vert-500 px-3 py-2"
                    onClick={() => setDraft(q, { ...d, lines: [...d.lines, { designation: "", detail: "", quantity: "1", unit: "" }] })}>
                    + Ajouter une ligne
                  </button>
                  <p className="flex justify-between border-t border-pierre-300 pt-2 font-titre text-lg text-vert-700">
                    <span>Total</span>
                    <span>{formatPi(draftTotal(d))} π</span>
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">Essence de bois
                      <input value={d.woodType} className={field} onChange={(e) => setDraft(q, { ...d, woodType: e.target.value })} /></label>
                    <label className="block">Finition
                      <input value={d.finish} placeholder="Vernis mat, teinte…" className={field} onChange={(e) => setDraft(q, { ...d, finish: e.target.value })} /></label>
                  </div>
                  <label className="block">Dimensions retenues
                    <input value={d.dimensions} className={field} onChange={(e) => setDraft(q, { ...d, dimensions: e.target.value })} /></label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">Délai de fabrication (jours)
                      <input type="number" min="1" value={d.delayDays} className={field} onChange={(e) => setDraft(q, { ...d, delayDays: e.target.value })} /></label>
                    <label className="block">Validité du devis (jours)
                      <input type="number" min="1" max="90" value={d.validityDays} className={field} onChange={(e) => setDraft(q, { ...d, validityDays: e.target.value })} /></label>
                  </div>
                  <label className="block">Garantie
                    <input value={d.warranty} className={field} onChange={(e) => setDraft(q, { ...d, warranty: e.target.value })} /></label>
                  <label className="block">Remarques (facultatif)
                    <textarea rows={2} value={d.notes} className={field} onChange={(e) => setDraft(q, { ...d, notes: e.target.value })} /></label>
                  <button onClick={() => send(q)} className="w-full rounded-lg bg-vert-700 px-4 py-2 text-ivoire">
                    Envoyer le devis au client
                  </button>
                </div>
              )}

              {q.quoteNumber && q.status !== "SUBMITTED" && (
                <div className="mt-2">
                  {q.status === "QUOTE_SENT" && <p>Devis envoyé : {formatPi(q.quoteAmountPi ?? 0)} π. En attente du client.</p>}
                  <button
                    onClick={() => token && openDocument(token, "quote", q.id).catch((e: Error) => setError(e.message))}
                    className="mt-2 w-full rounded-lg border border-vert-700 px-3 py-2 text-vert-700"
                  >
                    Télécharger le devis (PDF)
                  </button>
                </div>
              )}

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
          );
        })}
      </ul>
    </div>
  );
}
