import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { api, availabilityLabel, type Category, type Product } from "../lib/api";

export default function Boutique() {
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(params.get("search") ?? "");

  const category = params.get("category") ?? "";
  const availability = params.get("availability") ?? "";
  const sort = params.get("sort") ?? "recent";
  const page = Number(params.get("page") ?? "1");

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: true });
  };

  useEffect(() => {
    api<Category[]>("/api/categories").then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    setError("");
    const q = new URLSearchParams({ sort, page: String(page), limit: "12", mode: "shop" });
    if (category) q.set("category", category);
    if (availability) q.set("availability", availability);
    const s = params.get("search");
    if (s) q.set("search", s);
    api<{ total: number; items: Product[] }>(`/api/products?${q}`)
      .then((r) => {
        setItems(r.items);
        setTotal(r.total);
      })
      .catch(() => setError("Impossible de charger les meubles. Vérifiez votre connexion."))
      .finally(() => setLoading(false));
  }, [category, availability, sort, page, params]);

  const pages = Math.max(1, Math.ceil(total / 12));
  const field = "rounded-lg border border-pierre-300 bg-white px-3 py-2 text-sm";

  return (
    <main className="mx-auto max-w-5xl px-4 pt-4">
      <h1 className="font-titre text-2xl">La boutique</h1>
      <p className="mt-1 text-sm text-vert-500">Achetez directement, payez en Pi. Pour une réalisation sur mesure, passez par l'accueil et demandez un devis.</p>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          update("search", search.trim());
        }}
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un meuble"
          className={`${field} flex-1`}
        />
        <button className="rounded-lg bg-vert-700 px-4 text-sm text-ivoire">Chercher</button>
      </form>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <select value={category} onChange={(e) => update("category", e.target.value)} className={field}>
          <option value="">Catégories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <select value={availability} onChange={(e) => update("availability", e.target.value)} className={field}>
          <option value="">Disponibilité</option>
          {Object.entries(availabilityLabel).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select value={sort} onChange={(e) => update("sort", e.target.value)} className={field}>
          <option value="recent">Récents</option>
          <option value="price_asc">Prix croissant</option>
          <option value="price_desc">Prix décroissant</option>
        </select>
      </div>

      {error && <p className="mt-6 text-sm text-red-700">{error}</p>}
      {loading && <p className="mt-6 text-sm text-vert-500">Chargement…</p>}
      {!loading && !error && items.length === 0 && (
        <p className="mt-6 text-sm text-vert-500">Aucun meuble n'est encore en vente directe. Les prix arrivent bientôt.</p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>

      {pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-4 text-sm">
          <button disabled={page <= 1} onClick={() => update("page", String(page - 1))} className="disabled:opacity-40">
            ← Précédent
          </button>
          <span>
            {page} / {pages}
          </span>
          <button
            disabled={page >= pages}
            onClick={() => update("page", String(page + 1))}
            className="disabled:opacity-40"
          >
            Suivant →
          </button>
        </div>
      )}
    </main>
  );
}
