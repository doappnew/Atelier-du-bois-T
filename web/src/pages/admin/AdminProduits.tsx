import { useCallback, useEffect, useState, type FormEvent } from "react";
import ImagePicker from "../../components/ImagePicker";
import { apiAuth, availabilityLabel, type Availability, type Category, type Product } from "../../lib/api";
import { useAuth } from "../../lib/auth";

interface Form {
  id?: string;
  name: string;
  description: string;
  categoryId: string;
  pricePi: string;
  availability: Availability;
  stock: string;
  dimensions: string;
  woodType: string;
  finish: string;
  published: boolean;
  popular: boolean;
  forShop: boolean;
  forService: boolean;
  images: string[];
}

const empty = (categoryId: string): Form => ({
  name: "",
  description: "",
  categoryId,
  pricePi: "",
  availability: "AVAILABLE",
  stock: "",
  dimensions: "",
  woodType: "",
  finish: "",
  published: false,
  popular: false,
  forShop: true,
  forService: true,
  images: [],
});

export default function AdminProduits() {
  const { token } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (!token) return;
    apiAuth<Product[]>("/api/admin/products", token).then(setProducts).catch((e: Error) => setError(e.message));
    apiAuth<Category[]>("/api/admin/categories", token).then(setCategories).catch(() => {});
  }, [token]);
  useEffect(load, [load]);

  const visible = products.filter((p) => !(p as Product & { archived?: boolean }).archived);

  function edit(p: Product) {
    setForm({
      id: p.id,
      name: p.name,
      description: p.description,
      categoryId: p.category.id,
      pricePi: p.pricePi ? String(Number(p.pricePi)) : "",
      availability: p.availability,
      stock: p.stock !== null ? String(p.stock) : "",
      dimensions: p.dimensions ?? "",
      woodType: p.woodType ?? "",
      finish: p.finish ?? "",
      published: (p as Product & { published?: boolean }).published ?? false,
      popular: p.popular,
      forShop: (p as Product & { forShop?: boolean }).forShop ?? true,
      forService: (p as Product & { forService?: boolean }).forService ?? true,
      images: p.images.map((i) => i.url),
    });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!token || !form) return;
    setError("");
    const body = {
      name: form.name,
      description: form.description,
      categoryId: form.categoryId,
      pricePi: form.pricePi ? Number(form.pricePi) : null,
      availability: form.availability,
      stock: form.stock ? Number(form.stock) : null,
      dimensions: form.dimensions || null,
      woodType: form.woodType || null,
      finish: form.finish || null,
      published: form.published,
      popular: form.popular,
      forShop: form.forShop,
      forService: form.forService,
      images: form.images,
    };
    try {
      await apiAuth(form.id ? `/api/admin/products/${form.id}` : "/api/admin/products", token, {
        method: form.id ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      setForm(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible");
    }
  }

  async function archive(id: string) {
    if (!token || !window.confirm("Archiver ce produit ? Il ne sera plus visible.")) return;
    await apiAuth(`/api/admin/products/${id}/archive`, token, { method: "POST" }).catch(() => {});
    load();
  }

  const field = "mt-1 w-full rounded-lg border border-pierre-300 bg-white px-3 py-2 text-sm";
  const upd = (k: keyof Form) => (e: { target: { value: string } }) => setForm((f) => (f ? { ...f, [k]: e.target.value } : f));
  const chk = (k: "published" | "popular" | "forShop" | "forService", label: string) =>
    form && (
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} />
        {label}
      </label>
    );

  if (form)
    return (
      <form onSubmit={save} className="space-y-3 pb-6 text-sm">
        <h1 className="font-titre text-2xl">{form.id ? "Modifier le produit" : "Nouveau produit"}</h1>
        <label className="block">Nom<input required value={form.name} onChange={upd("name")} className={field} /></label>
        <label className="block">Description<textarea required rows={4} value={form.description} onChange={upd("description")} className={field} /></label>
        <label className="block">Catégorie
          <select required value={form.categoryId} onChange={upd("categoryId")} className={field}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">Prix en Pi (vide = sur devis)<input type="number" step="any" min="0" value={form.pricePi} onChange={upd("pricePi")} className={field} /></label>
          <label className="block">Quantité disponible<input type="number" min="0" value={form.stock} onChange={upd("stock")} className={field} /></label>
        </div>
        <label className="block">Disponibilité
          <select value={form.availability} onChange={upd("availability")} className={field}>
            {Object.entries(availabilityLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="block">Dimensions<input value={form.dimensions} onChange={upd("dimensions")} className={field} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">Type de bois<input value={form.woodType} onChange={upd("woodType")} className={field} /></label>
          <label className="block">Finition<input value={form.finish} onChange={upd("finish")} className={field} /></label>
        </div>

        <div>
          <p>Photos</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {form.images.map((url, i) => (
              <div key={url} className="relative h-20 w-20">
                <img src={url} alt="" className="h-full w-full rounded-lg object-cover" />
                <button type="button" onClick={() => setForm({ ...form, images: form.images.filter((_, j) => j !== i) })}
                  className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-xs text-white">×</button>
                {i > 0 && (
                  <button type="button" onClick={() => {
                    const a = [...form.images]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; setForm({ ...form, images: a });
                  }} className="absolute bottom-0 left-0 rounded bg-black/60 px-1 text-xs text-white">←</button>
                )}
              </div>
            ))}
          </div>
          <div className="mt-2"><ImagePicker onUploaded={(url) => setForm((f) => (f ? { ...f, images: [...f.images, url] } : f))} /></div>
          <p className="mt-1 text-xs text-vert-500">La première photo est l'image principale.</p>
        </div>

        <div className="space-y-1">
          {chk("forService", "Afficher dans les prestations (accueil, sur devis)")}
          {chk("forShop", "Vendre dans la boutique (achat direct, prix obligatoire)")}
          {chk("popular", "Produit populaire")}
          {chk("published", "Publié (visible par les clients)")}
        </div>

        {error && <p className="text-red-700">{error}</p>}
        <div className="flex gap-2">
          <button className="flex-1 rounded-lg bg-vert-700 px-4 py-3 text-ivoire">Enregistrer</button>
          <button type="button" onClick={() => setForm(null)} className="rounded-lg border border-pierre-300 px-4 py-3">Annuler</button>
        </div>
      </form>
    );

  return (
    <div className="pb-6">
      <div className="flex items-center justify-between">
        <h1 className="font-titre text-2xl">Produits</h1>
        <button onClick={() => setForm(empty(categories[0]?.id ?? ""))} className="rounded-lg bg-vert-700 px-4 py-2 text-sm text-ivoire">
          + Nouveau
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      <ul className="mt-3 space-y-2">
        {visible.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-xl border border-pierre-300 bg-white p-2 text-sm">
            <img src={p.images[0]?.url} alt="" className="h-14 w-14 rounded-lg object-cover" />
            <div className="flex-1">
              <p className="font-medium">{p.name}</p>
              <p className="text-xs text-vert-500">
                {p.category.name} · {p.pricePi ? `${Number(p.pricePi)} π` : "sans prix"} ·{" "}
                {(p as Product & { published?: boolean }).published ? "publié" : "non publié"}
              </p>
            </div>
            <button onClick={() => edit(p)} className="underline">Modifier</button>
            <button onClick={() => archive(p.id)} className="text-vert-500 underline">Archiver</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
