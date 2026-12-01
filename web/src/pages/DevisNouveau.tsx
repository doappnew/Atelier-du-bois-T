import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, apiAuth, formatPi, type Product, type Quote } from "../lib/api";
import { useAuth } from "../lib/auth";

export default function DevisNouveau() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { token, login } = useAuth();
  const slug = params.get("produit");

  const [product, setProduct] = useState<Product | null>(null);
  const [fee, setFee] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    customerName: "",
    phone: "",
    furnitureType: "",
    dimensions: "",
    woodType: "",
    description: "",
  });

  useEffect(() => {
    api<{ feePi: number | null }>("/api/settings/quote-fee")
      .then((r) => setFee(r.feePi))
      .catch(() => {});
    if (slug)
      api<Product>(`/api/products/${slug}`)
        .then((p) => {
          setProduct(p);
          setForm((f) => ({ ...f, furnitureType: f.furnitureType || p.name }));
        })
        .catch(() => {});
  }, [slug]);

  // Frais = prix de la prestation choisie, sinon réglage général (le serveur recalcule de toute façon).
  const productFee = product?.pricePi != null && Number(product.pricePi) > 0 ? Number(product.pricePi) : null;
  const shownFee = productFee ?? fee;

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!token) {
      try {
        await login();
      } catch {
        setError("Connexion Pi impossible. Ouvrez l'application dans Pi Browser.");
      }
      return;
    }
    setBusy(true);
    try {
      const body = {
        ...form,
        dimensions: form.dimensions || undefined,
        woodType: form.woodType || undefined,
        productId: product?.id,
      };
      await apiAuth<Quote>("/api/quotes", token, { method: "POST", body: JSON.stringify(body) });
      navigate("/mes-devis?nouveau=1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Envoi impossible");
    } finally {
      setBusy(false);
    }
  }

  const field = "mt-1 w-full rounded-lg border border-pierre-300 bg-white px-3 py-2 text-sm";

  return (
    <main className="mx-auto max-w-xl px-4 pt-4">
      <Link to="/" className="text-sm text-vert-500">
        ← Retour à l'accueil
      </Link>
      <h1 className="mt-2 font-titre text-2xl">Demander un devis</h1>
      {product && (
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-pierre-300 bg-white p-3">
          {product.images[0] && <img src={product.images[0].url} alt="" className="h-16 w-16 rounded-lg object-cover" />}
          <p className="text-sm font-medium">{product.name}</p>
        </div>
      )}
      <p className="mt-3 rounded-xl bg-pierre-100 p-3 text-sm text-vert-700">
        {shownFee
          ? `Des frais de devis de ${formatPi(shownFee)} π sont à payer pour que le menuisier étudie votre demande.`
          : "Les frais de devis ne sont pas encore définis : la demande n'est pas encore possible."}
      </p>

      <form onSubmit={submit} className="mt-4 space-y-3 text-sm">
        <label className="block">
          Votre nom
          <input required minLength={2} value={form.customerName} onChange={set("customerName")} className={field} />
        </label>
        <label className="block">
          Téléphone
          <input required minLength={6} type="tel" value={form.phone} onChange={set("phone")} className={field} />
        </label>
        <label className="block">
          Type de meuble
          <input required minLength={2} value={form.furnitureType} onChange={set("furnitureType")} className={field} />
        </label>
        <label className="block">
          Dimensions souhaitées (facultatif)
          <input value={form.dimensions} onChange={set("dimensions")} className={field} />
        </label>
        <label className="block">
          Type de bois (facultatif)
          <input value={form.woodType} onChange={set("woodType")} className={field} />
        </label>
        <label className="block">
          Décrivez votre projet
          <textarea
            required
            minLength={10}
            rows={5}
            value={form.description}
            onChange={set("description")}
            className={field}
          />
        </label>
        {error && <p className="text-red-700">{error}</p>}
        <button
          disabled={busy || shownFee === null}
          className="w-full rounded-lg bg-vert-700 px-4 py-3 text-ivoire disabled:opacity-50"
        >
          {token ? "Envoyer ma demande" : "Se connecter avec Pi pour continuer"}
        </button>
      </form>
    </main>
  );
}
