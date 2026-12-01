import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, availabilityLabel, hasPrice, priceLabel, type Product } from "../lib/api";
import { useCart } from "../lib/cart";

export default function Produit() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { add } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");
  const [current, setCurrent] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    api<Product>(`/api/products/${slug}`)
      .then(setProduct)
      .catch((e: Error) => setError(e.message));
  }, [slug]);

  if (error) return <p className="p-6 text-vert-500">Ce meuble est introuvable.</p>;
  if (!product) return <p className="p-6 text-vert-500">Chargement…</p>;

  const orderable = hasPrice(product) && product.availability !== "OUT_OF_STOCK";
  const details: [string, string | null][] = [
    ["Dimensions", product.dimensions],
    ["Type de bois", product.woodType],
    ["Finition", product.finish],
    ["Quantité disponible", product.stock !== null ? String(product.stock) : null],
  ];

  return (
    <main className="mx-auto max-w-3xl px-4 pt-4">
      <Link to="/boutique" className="text-sm text-vert-500">
        ← Retour à la boutique
      </Link>
      <div className="mt-3 aspect-[4/3] overflow-hidden rounded-xl bg-pierre-100">
        {product.images[current] && (
          <img src={product.images[current].url} alt={product.name} className="h-full w-full object-cover" />
        )}
      </div>
      {product.images.length > 1 && (
        <div className="mt-2 flex gap-2">
          {product.images.map((im, i) => (
            <button
              key={im.id}
              onClick={() => setCurrent(i)}
              className={`h-16 w-16 overflow-hidden rounded-lg border-2 ${i === current ? "border-vert-700" : "border-transparent"}`}
            >
              <img src={im.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      <p className="mt-4 text-xs text-vert-500">{product.category.name}</p>
      <h1 className="font-titre text-2xl">{product.name}</h1>
      <p className="mt-1 font-titre text-2xl text-vert-700">{priceLabel(product)}</p>
      <p className="mt-1 text-sm text-piVert">{availabilityLabel[product.availability]}</p>
      <p className="mt-4 text-sm leading-relaxed">{product.description}</p>

      <dl className="mt-4 divide-y divide-pierre-300 rounded-xl border border-pierre-300 bg-white text-sm">
        {details.map(
          ([k, v]) =>
            v && (
              <div key={k} className="flex justify-between px-4 py-2">
                <dt className="text-vert-500">{k}</dt>
                <dd>{v}</dd>
              </div>
            ),
        )}
      </dl>

      {orderable && (
        <div className="mt-5 flex items-center gap-3">
          <div className="flex items-center rounded-lg border border-pierre-300 bg-white">
            <button className="px-3 py-2" onClick={() => setQty((q) => Math.max(1, q - 1))}>
              −
            </button>
            <span className="w-8 text-center">{qty}</span>
            <button className="px-3 py-2" onClick={() => setQty((q) => Math.min(99, q + 1))}>
              +
            </button>
          </div>
          <button
            onClick={() => {
              add(product, qty);
              setAdded(true);
            }}
            className="flex-1 rounded-lg bg-vert-700 px-4 py-3 text-ivoire hover:bg-vert-900"
          >
            Ajouter au panier
          </button>
        </div>
      )}
      {added && (
        <button
          onClick={() => navigate("/panier")}
          className="mt-3 w-full rounded-lg bg-piVert px-4 py-3 text-white"
        >
          Commander
        </button>
      )}
      {!hasPrice(product) && (
        <p className="mt-5 rounded-xl bg-pierre-100 p-4 text-sm text-vert-700">
          Ce meuble n'est pas encore en vente directe. Pour une réalisation, demandez un devis depuis l'accueil.
        </p>
      )}
    </main>
  );
}
