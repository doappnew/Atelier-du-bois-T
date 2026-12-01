import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Product } from "../lib/api";

const steps = [
  "Choisissez une réalisation et envoyez votre demande de devis (frais de devis en Pi).",
  "Notre menuisier étudie votre demande et vous envoie un devis avec le montant.",
  "Vous acceptez et payez en Pi, ou vous refusez le devis.",
  "Nous programmons la fabrication et vous prévenons.",
];

export default function Accueil() {
  const [services, setServices] = useState<Product[]>([]);
  const [fee, setFee] = useState<number | null>(null);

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
      <section className="mt-4 rounded-2xl bg-brun-700 px-6 py-10 text-creme">
        <h1 className="font-titre text-3xl leading-tight">Le bois prend vie</h1>
        <p className="mt-2 max-w-md text-beige-300">
          Des meubles durables, élégants et authentiques, façonnés par notre menuiserie. Choisissez une réalisation et
          demandez votre devis.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href="#prestations" className="rounded-lg bg-beige-100 px-5 py-3 font-medium text-brun-900">
            Voir nos prestations
          </a>
          <Link to="/boutique" className="rounded-lg border border-beige-300 px-5 py-3 text-creme">
            Acheter en boutique
          </Link>
        </div>
      </section>

      <section id="prestations" className="mt-8">
        <h2 className="font-titre text-xl">Nos prestations sur devis</h2>
        <p className="mt-1 text-sm text-brun-500">
          Touchez une réalisation pour demander un devis{fee ? ` (frais de devis : ${fee} π)` : ""}.
        </p>
        {services.length === 0 ? (
          <p className="mt-3 text-sm text-brun-500">Nos réalisations arrivent bientôt.</p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {services.map((p) => (
              <Link
                key={p.id}
                to={`/devis/nouveau?produit=${p.slug}`}
                className="block overflow-hidden rounded-xl border border-beige-300 bg-white shadow-sm transition hover:shadow-md"
              >
                <div className="aspect-square bg-beige-100">
                  {p.images[0] && (
                    <img src={p.images[0].url} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="p-3">
                  <p className="text-xs text-brun-500">{p.category.name}</p>
                  <h3 className="mt-0.5 line-clamp-2 text-sm font-medium">{p.name}</h3>
                  <p className="mt-2 text-sm font-medium text-brun-700">Demander un devis →</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="mt-10 rounded-2xl bg-beige-100 p-6">
        <h2 className="font-titre text-xl">Comment ça marche</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          {steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <Link
          to="/devis/nouveau"
          className="mt-4 inline-block rounded-lg bg-brun-700 px-5 py-3 text-sm text-creme"
        >
          Meuble sur mesure : demander un devis
        </Link>
      </section>
    </main>
  );
}
