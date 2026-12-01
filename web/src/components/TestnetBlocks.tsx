import { useState } from "react";
import { api, apiAuth, formatPi, type Product } from "../lib/api";
import { payWithPi } from "../lib/pay";
import { requestWalletAddress } from "../lib/pi";
import type { TestnetStatus } from "../lib/testnet";

const TEST_NOTE = "TEST_TESTNET"; // repère posé sur la commande d'essai (compté côté administration)
const box = "mt-4 rounded-xl border border-pierre-300 bg-white p-4 text-sm";

// Test 1 : facultatif, ouvert à tous. Visible jusqu'à la clôture par l'administrateur.
export function PaymentTestBlock({ token, username, status }: { token: string; username: string; status: TestnetStatus | null }) {
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  if (!status || status.closed) return null;

  async function run() {
    setError("");
    setMsg("");
    if (phone.trim().length < 6) return setError("Indiquez un numéro de téléphone pour la commande d'essai.");
    setBusy(true);
    try {
      // Le paiement d'essai utilise le système existant : la commande la moins chère de la boutique, en retrait.
      const r = await api<{ items: Product[] }>("/api/products?mode=shop&sort=price_asc&limit=1");
      const product = r.items[0];
      if (!product) throw new Error("Aucun article disponible pour le test.");
      await payWithPi(token, {
        kind: "ORDER",
        items: [{ productId: product.id, quantity: 1 }],
        delivery: { mode: "PICKUP", fullName: username, phone: phone.trim(), city: "", address: "", note: TEST_NOTE },
      });
      setMsg(`Paiement d'essai confirmé ✔ (${formatPi(product.pricePi ?? 0)} π, Pi Testnet).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Le paiement d'essai a échoué.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={box}>
      <h2 className="font-titre text-base">Test de paiement Testnet (facultatif)</h2>
      <p className="mt-1 text-vert-700">
        Payez un petit montant d'essai pour vérifier que le paiement fonctionne. Réseau Pi Testnet : aucun Pi réel n'est
        dépensé. Vous pouvez le faire quand vous voulez.
      </p>
      <input
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        type="tel"
        placeholder="Votre téléphone"
        className="mt-3 w-full rounded-lg border border-pierre-300 px-3 py-2"
      />
      <button onClick={run} disabled={busy} className="mt-2 w-full rounded-lg bg-piVert px-4 py-3 text-white disabled:opacity-60">
        {busy ? "Paiement en cours…" : "Faire un paiement d'essai"}
      </button>
      {msg && <p className="mt-2 text-vert-700">{msg}</p>}
      {error && <p className="mt-2 text-red-700">{error}</p>}
    </section>
  );
}

// Test 2 : réception d'un envoi de test (5 pionniers). Disparaît dès que l'envoi est reçu, que les 5 sont servis,
// que l'administrateur clôture ou que le test est désactivé. Le message « reçu » ne s'affiche qu'une fois.
export function ReceptionTestBlock({ token, status, refresh }: { token: string; status: TestnetStatus | null; refresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");

  async function receive() {
    setError("");
    setBusy(true);
    try {
      await requestWalletAddress(); // droit « wallet_address » demandé seulement ici
      const r = await apiAuth<{ pending?: boolean; message?: string }>("/api/testnet-payout", token, { method: "POST" });
      setDone(r.pending ? (r.message ?? "Envoi effectué, confirmation en cours.") : "Envoi de test reçu ✔");
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "L'envoi de test a échoué.");
    } finally {
      setBusy(false);
    }
  }

  if (done) return <section className={box}><p className="font-medium text-vert-700">{done}</p></section>;
  if (!status?.available) return null;

  return (
    <section className={box}>
      <h2 className="font-titre text-base">Test de réception Testnet</h2>
      <p className="mt-1 text-vert-700">
        Cinq pionniers peuvent recevoir un petit envoi de test de l'application. Un seul envoi par compte.
      </p>
      <button onClick={receive} disabled={busy} className="mt-3 w-full rounded-lg bg-vert-700 px-4 py-3 text-ivoire disabled:opacity-60">
        {busy ? "Envoi en cours…" : "Recevoir mon envoi de test (Testnet)"}
      </button>
      <p className="mt-2 text-center text-xs text-vert-500">Réseau Pi Testnet : aucun Pi réel n'est dépensé.</p>
      {error && <p className="mt-2 text-red-700">{error}</p>}
    </section>
  );
}
