import { useEffect, useState, type FormEvent } from "react";
import { api, apiAuth, type Category } from "../../lib/api";
import { useAuth } from "../../lib/auth";

export default function AdminReglages() {
  const { token } = useAuth();
  const [fee, setFee] = useState("");
  const [msg, setMsg] = useState("");
  const [cats, setCats] = useState<(Category & { _count?: { products: number } })[]>([]);
  const [newCat, setNewCat] = useState("");

  const loadCats = () => {
    if (token) apiAuth<typeof cats>("/api/admin/categories", token).then(setCats).catch(() => {});
  };
  useEffect(() => {
    api<{ feePi: number | null }>("/api/settings/quote-fee").then((r) => setFee(r.feePi ? String(r.feePi) : "")).catch(() => {});
    loadCats();
  }, [token]);

  async function saveFee(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    try {
      await apiAuth("/api/admin/settings/quote-fee", token, { method: "PUT", body: JSON.stringify({ feePi: Number(fee) }) });
      setMsg("Frais de devis enregistrés.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Erreur");
    }
  }

  async function addCat(e: FormEvent) {
    e.preventDefault();
    if (!token || !newCat.trim()) return;
    await apiAuth("/api/admin/categories", token, { method: "POST", body: JSON.stringify({ name: newCat }) }).catch((er: Error) => setMsg(er.message));
    setNewCat("");
    loadCats();
  }

  async function delCat(id: string) {
    if (!token) return;
    try {
      await apiAuth(`/api/admin/categories/${id}`, token, { method: "DELETE" });
      loadCats();
    } catch (er) {
      setMsg(er instanceof Error ? er.message : "Erreur");
    }
  }

  const field = "rounded-lg border border-pierre-300 bg-white px-3 py-2 text-sm";
  return (
    <div className="pb-6 text-sm">
      <h1 className="font-titre text-2xl">Réglages</h1>
      <form onSubmit={saveFee} className="mt-4">
        <label className="block">Frais de devis (en π)
          <div className="mt-1 flex gap-2">
            <input type="number" step="any" min="0" required value={fee} onChange={(e) => setFee(e.target.value)} className={`${field} flex-1`} />
            <button className="rounded-lg bg-vert-700 px-4 text-ivoire">Enregistrer</button>
          </div>
        </label>
      </form>
      {msg && <p className="mt-2 text-vert-700">{msg}</p>}

      <h2 className="mt-6 font-titre text-xl">Catégories</h2>
      <ul className="mt-2 space-y-1">
        {cats.map((c) => (
          <li key={c.id} className="flex items-center justify-between rounded-lg border border-pierre-300 bg-white px-3 py-2">
            <span>{c.name} <span className="text-xs text-vert-500">({c._count?.products ?? 0})</span></span>
            <button onClick={() => delCat(c.id)} className="text-vert-500 underline">Supprimer</button>
          </li>
        ))}
      </ul>
      <form onSubmit={addCat} className="mt-3 flex gap-2">
        <input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Nouvelle catégorie" className={`${field} flex-1`} />
        <button className="rounded-lg border border-vert-500 px-4">Ajouter</button>
      </form>
    </div>
  );
}
