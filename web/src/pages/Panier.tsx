import { useState } from "react";
import { Link } from "react-router-dom";
import { formatPi, priceLabel } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useCart } from "../lib/cart";
import { payWithPi } from "../lib/pay";
import { PI_NETWORK_LABEL } from "../lib/pi";

export default function Panier() {
  const { lines, setQuantity, remove, totalPi, clear } = useCart();
  const { token, login } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [paid, setPaid] = useState(false);

  async function pay() {
    setError("");
    setBusy(true);
    try {
      let t = token;
      if (!t) {
        await login();
        t = localStorage.getItem("atelier-du-bois-session");
      }
      if (!t) throw new Error("Connexion requise.");
      await payWithPi(t, {
        kind: "ORDER",
        items: lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
      });
      clear();
      setPaid(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Le paiement a échoué.");
    } finally {
      setBusy(false);
    }
  }

  if (paid)
    return (
      <main className="mx-auto max-w-3xl px-4 pt-6">
        <h1 className="font-titre text-2xl">Paiement confirmé</h1>
        <p className="mt-3 text-vert-700">Merci ! Votre paiement Pi est bien reçu. Le menuisier prépare votre commande.</p>
        <Link to="/boutique" className="mt-4 inline-block rounded-lg bg-vert-700 px-5 py-3 text-ivoire">
          Retour à la boutique
        </Link>
      </main>
    );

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
        onClick={pay}
        disabled={busy}
        className="mt-3 w-full rounded-lg bg-piVert px-4 py-3 font-medium text-white disabled:opacity-60"
      >
        {busy ? "Paiement en cours…" : `Payer en Pi (${formatPi(totalPi)} π)`}
      </button>
      <p className="mt-2 text-center text-xs text-vert-500">{PI_NETWORK_LABEL}</p>
      {error && <p className="mt-3 text-center text-sm text-red-700">{error}</p>}
    </main>
  );
}
