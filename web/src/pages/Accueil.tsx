import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { api, type Category, type Product } from "../lib/api";

export default function Accueil() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [recent, setRecent] = useState<Product[]>([]);

  useEffect(() => {
    api<Category[]>("/api/categories").then(setCategories).catch(() => {});
    api<{ items: Product[] }>("/api/products?limit=6")
      .then((r) => setRecent(r.items))
      .catch(() => {});
  }, []);

  return (
    <main className="mx-auto max-w-5xl px-4">
      <section className="mt-4 rounded-2xl bg-brun-700 px-6 py-10 text-creme">
        <h1 className="font-titre text-3xl leading-tight">Le bois prend vie</h1>
        <p className="mt-2 max-w-md text-beige-300">
          Des meubles durables, élégants et authentiques, façonnés par notre menuiserie.
        </p>
        <Link
          to="/catalogue"
          className="mt-5 inline-block rounded-lg bg-beige-100 px-5 py-3 font-medium text-brun-900"
        >
          Découvrir nos meubles
        </Link>
      </section>

      <section className="mt-8">
        <h2 className="font-titre text-xl">Nos catégories</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {categories.map((c) => (
            <Link
              key={c.id}
              to={`/catalogue?category=${c.slug}`}
              className="rounded-full border border-beige-300 bg-white px-4 py-2 text-sm text-brun-700"
            >
              {c.name}
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-baseline justify-between">
          <h2 className="font-titre text-xl">Nouveautés</h2>
          <Link to="/catalogue" className="text-sm text-brun-500">
            Voir tout
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="mt-3 text-sm text-brun-500">Les premiers meubles arrivent bientôt.</p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {recent.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-10 rounded-2xl bg-beige-100 p-6">
        <h2 className="font-titre text-xl">Un meuble sur mesure ?</h2>
        <p className="mt-1 text-sm text-brun-500">
          Dites-nous ce que vous imaginez, nous vous répondons avec un devis.
        </p>
      </section>
    </main>
  );
}
