import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, priceLabel, type Product } from "../lib/api";

const steps = [
  "Choisissez une réalisation et envoyez votre demande de devis (frais de devis en Pi).",
  "Notre menuisier étudie votre demande et vous envoie un devis avec le montant.",
  "Vous acceptez et payez en Pi, ou vous refusez le devis.",
  "Nous programmons la fabrication et vous prévenons.",
];

export default function Accueil() {
  const [services, setServices] = useState<Product[]>([]);
  const [fee, setFee] = useState<number | null>(null);
  const [slide, setSlide] = useState(0);

  // Images du fond de la bannière : quelques produits, changées toutes les 2 secondes.
  const slides = useMemo(
    () => services.filter((p) => p.images[0]).slice(0, 8).map((p) => p.images[0].url),
    [services],
  );
  useEffect(() => {
    if (slides.length < 2) return;
    const t = setInterval(() => setSlide((s) => (s + 1) % slides.length), 2000);
    return () => clearInterval(t);
  }, [slides.length]);

  useEffect(() => {
    api<{ items: Product[] }>("/api/products?mode=service&limit=60")
      .then((r) => setServices(r.items))
      .catch(() => {});
    api<{ feePi: number | null }>("/api/settings/quote-fee")
      .then((r) => setFee(r.feePi))
      .catch(() => {});
  }, []);

  return (
    <main className="mx-auto max-w-5xl px-4">
      <section className="relative mt-3 h-44 overflow-hidden rounded-2xl bg-vert-700 text-ivoire">
        {slides.map((url, i) => (
          <img
            key={url}
            src={url}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${i === slide ? "opacity-100" : "opacity-0"}`}
          />
        ))}
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/65 to-transparent px-4 pb-3 pt-10">
          <h1 className="font-titre text-xl leading-tight drop-shadow">Le bois prend vie</h1>
          <div className="flex gap-2 text-xs">
            <a href="#prestations" className="rounded-lg bg-pierre-100 px-3 py-2 font-medium text-vert-900">
              Prestations
            </a>
            <Link to="/boutique" className="rounded-lg border border-pierre-100 px-3 py-2">
              Boutique
            </Link>
          </div>
        </div>
      </section>

      <section id="prestations" className="mt-8">
        <h2 className="font-titre text-xl">Nos prestations sur devis</h2>
        <p className="mt-1 text-sm text-vert-500">
          Choisissez une réalisation et demandez un devis{fee ? ` (frais de devis : ${fee} π)` : ""}.
        </p>
        {services.length === 0 ? (
          <p className="mt-3 text-sm text-vert-500">Nos réalisations arrivent bientôt.</p>
        ) : (
          <div className="mt-3 space-y-4">
            {services.map((p) => (
              <article key={p.id} className="rounded-2xl border border-pierre-300 bg-white p-3 shadow-sm">
                <div className="aspect-[16/10] overflow-hidden rounded-xl bg-pierre-100">
                  {p.images[0] && (
                    <img src={p.images[0].url} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
                  )}
                </div>
                <h3 className="mt-3 font-titre text-lg font-semibold leading-snug">{p.name}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-vert-500">{p.description}</p>
                <div className="mt-3 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-vert-500">À partir de</p>
                    <p className="font-titre text-xl font-semibold text-vert-700">{priceLabel(p)}</p>
                  </div>
                  <Link
                    to={`/devis/nouveau?produit=${p.slug}`}
                    className="rounded-xl bg-vert-700 px-6 py-3 text-sm font-semibold text-ivoire hover:bg-vert-900"
                  >
                    Demander
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="mt-10 rounded-2xl bg-pierre-100 p-6">
        <h2 className="font-titre text-xl">Comment ça marche</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          {steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <Link
          to="/devis/nouveau"
          className="mt-4 inline-block rounded-lg bg-vert-700 px-5 py-3 text-sm text-ivoire"
        >
          Meuble sur mesure : demander un devis
        </Link>
      </section>
    </main>
  );
}
