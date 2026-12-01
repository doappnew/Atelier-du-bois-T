import { Link } from "react-router-dom";
import { formatPi, priceLabel } from "../lib/api";
import { useCart } from "../lib/cart";

export default function Panier() {
  const { lines, setQuantity, remove, totalPi } = useCart();

  if (lines.length === 0)
    return (
      <main className="mx-auto max-w-3xl px-4 pt-6">
        <h1 className="font-titre text-2xl">Mon panier</h1>
        <p className="mt-3 text-vert-500">Votre panier est vide.</p>
        <Link to="/boutique" className="mt-4 inline-block rounded-lg bg-vert-700 px-5 py-3 text-ivoire">
          Continuer les achats
        </Link>
      </main>
    );

  return (
    <main className="mx-auto max-w-3xl px-4 pt-6">
      <h1 className="font-titre text-2xl">Mon panier</h1>
      <ul className="mt-4 space-y-3">
        {lines.map(({ product, quantity }) => (
          <li key={product.id} className="flex gap-3 rounded-xl border border-pierre-300 bg-white p-3">
            <img src={product.images[0]?.url} alt="" className="h-20 w-20 rounded-lg object-cover" />
            <div className="flex-1">
              <p className="text-sm font-medium">{product.name}</p>
              <p className="font-titre text-vert-700">{priceLabel(product)}</p>
              <div className="mt-2 flex items-center gap-3 text-sm">
                <div className="flex items-center rounded-lg border border-pierre-300">
                  <button className="px-3 py-1" onClick={() => setQuantity(product.id, quantity - 1)}>
                    −
                  </button>
                  <span className="w-6 text-center">{quantity}</span>
                  <button className="px-3 py-1" onClick={() => setQuantity(product.id, quantity + 1)}>
                    +
                  </button>
                </div>
                <button onClick={() => remove(product.id)} className="text-vert-500 underline">
                  Supprimer
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5 rounded-xl bg-pierre-100 p-4">
        <div className="flex justify-between font-titre text-lg">
          <span>Total</span>
          <span>{formatPi(totalPi)} π</span>
        </div>
        <p className="mt-1 text-xs text-vert-500">
          Le montant définitif est recalculé par le serveur avant le paiement. Les frais de livraison seront ajoutés
          à l'étape suivante.
        </p>
      </div>

      <Link to="/boutique" className="mt-4 block text-center text-sm text-vert-500">
        Continuer les achats
      </Link>
      <button
        disabled
        className="mt-3 w-full rounded-lg bg-piVert px-4 py-3 text-white opacity-50"
        title="Disponible après l'étape paiement"
      >
        Passer à la commande (bientôt)
      </button>
    </main>
  );
}
