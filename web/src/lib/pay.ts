// Paiement Pi côté navigateur. Le montant vient du serveur (/prepare) ; ici on ne fait que relayer
// les identifiants de paiement entre le SDK Pi et notre serveur.
import { apiAuth, type Delivery } from "./api";
import { initPi, piErrorMessage, requestPaymentsScope, takePendingIncomplete } from "./pi";

export type PayTarget =
  | { kind: "ORDER"; items: { productId: string; quantity: number }[]; delivery: Delivery }
  | { kind: "QUOTE_FEE"; quoteId: string }
  | { kind: "QUOTE_SERVICE"; quoteId: string; delivery: Delivery };

interface Prepared {
  paymentId: string;
  amount: number;
  memo: string;
  metadata: Record<string, unknown>;
}

// Envoie au serveur les paiements interrompus signalés par Pi (connexion ou moment de payer).
export async function resolveIncomplete(token: string) {
  for (const piPaymentId of takePendingIncomplete()) {
    try {
      await apiAuth("/api/payments/incomplete", token, { method: "POST", body: JSON.stringify({ piPaymentId }) });
    } catch {
      /* sera retenté à la prochaine connexion ou au prochain paiement */
    }
  }
}

// Lance un paiement. Résout quand le serveur a confirmé ; rejette avec un message lisible sinon.
// Renvoie l'identifiant du paiement (pour télécharger le reçu).
export async function payWithPi(token: string, target: PayTarget): Promise<string> {
  if (!window.Pi) throw new Error("Ouvrez l'application dans Pi Browser.");
  initPi();
  await requestPaymentsScope(); // droit « payments » demandé seulement ici
  await resolveIncomplete(token); // un paiement interrompu doit être réglé avant d'en créer un autre

  const prep = await apiAuth<Prepared>("/api/payments/prepare", token, {
    method: "POST",
    body: JSON.stringify(target),
  });

  const post = (path: string, body: object) =>
    apiAuth(`/api/payments/${path}`, token, { method: "POST", body: JSON.stringify(body) });

  return new Promise<string>((resolve, reject) => {
    try {
      window.Pi!.createPayment(
        { amount: prep.amount, memo: prep.memo, metadata: prep.metadata },
        {
          onReadyForServerApproval: (piPaymentId) => {
            post("approve", { piPaymentId }).catch((e) => reject(new Error(piErrorMessage(e, "Approbation impossible."))));
          },
          onReadyForServerCompletion: (piPaymentId, txid) => {
            post("complete", { piPaymentId, txid })
              .then(() => resolve(prep.paymentId))
              .catch((e) => reject(new Error(piErrorMessage(e, "Confirmation impossible."))));
          },
          onCancel: (piPaymentId) => {
            post("cancel", { piPaymentId }).catch(() => undefined);
            reject(new Error("Paiement annulé."));
          },
          onError: (error, payment) => {
            if (payment?.identifier) post("cancel", { piPaymentId: payment.identifier }).catch(() => undefined);
            reject(new Error(piErrorMessage(error, "Le paiement Pi a échoué.")));
          },
        },
      );
    } catch (e) {
      reject(new Error(piErrorMessage(e, "Le paiement Pi a échoué.")));
    }
  });
}
