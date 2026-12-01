// Intégration Pi côté navigateur. Le SDK n'existe que dans Pi Browser.
// Doc : Pi.init avant tout, puis Pi.authenticate(scopes, onIncompletePaymentFound).

interface PiAuthResult {
  accessToken: string;
  user: { uid: string; username?: string; walletAddress?: string };
}
export interface PiPaymentData {
  amount: number;
  memo: string;
  metadata: Record<string, unknown>;
}
export interface PiPaymentCallbacks {
  onReadyForServerApproval: (paymentId: string) => void;
  onReadyForServerCompletion: (paymentId: string, txid: string) => void;
  onCancel: (paymentId: string) => void;
  onError: (error: Error, payment?: { identifier?: string }) => void;
}
interface PiSdk {
  init(opts: { version: string; sandbox?: boolean }): void;
  authenticate(
    scopes: string[],
    onIncompletePaymentFound: (payment: { identifier: string }) => void,
  ): Promise<PiAuthResult>;
  createPayment(data: PiPaymentData, callbacks: PiPaymentCallbacks): void;
}
declare global {
  interface Window {
    Pi?: PiSdk;
  }
}

// Vide en production : le site et l'API partagent la même adresse.
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "";
// `sandbox` n'est envoyé que si VITE_PI_SANDBOX vaut exactement "true".
const SANDBOX = import.meta.env.VITE_PI_SANDBOX === "true";
export const PI_NETWORK_LABEL = (import.meta.env.VITE_PI_NETWORK as string | undefined) ?? "Pi Testnet";

export const isPiBrowser = () => typeof window !== "undefined" && !!window.Pi;

export const PAYMENTS_DENIED_MESSAGE =
  "Les paiements Pi ne sont pas activés pour votre compte ou ont été refusés.";

let initialised = false;
// Pi.init une seule fois par chargement de page.
export function initPi() {
  if (!window.Pi) return false;
  if (initialised) return true;
  window.Pi.init(SANDBOX ? { version: "2.0", sandbox: true } : { version: "2.0" });
  initialised = true;
  return true;
}

// Message lisible : on montre le message du SDK quand il existe.
export function piErrorMessage(err: unknown, fallback: string) {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err) return err;
  return fallback;
}

// Paiements interrompus détectés par Pi : on garde leur identifiant, puis lib/pay.ts les envoie
// au serveur dès que la session existe (après la connexion, ou juste avant un nouveau paiement).
const pendingIncomplete = new Set<string>();
export const takePendingIncomplete = () => {
  const ids = [...pendingIncomplete];
  pendingIncomplete.clear();
  return ids;
};
const onIncomplete = (p: { identifier: string }) => {
  if (p?.identifier) pendingIncomplete.add(p.identifier);
};

// Connexion : uniquement le scope "username". Le scope "payments" est demandé juste avant un paiement.
// Envoie UNIQUEMENT l'accessToken au serveur, qui le vérifie auprès de Pi.
export async function loginWithPi() {
  if (!window.Pi) throw new Error("Ouvrez l'application dans Pi Browser.");
  initPi();
  let auth: PiAuthResult;
  try {
    auth = await window.Pi.authenticate(["username"], onIncomplete);
  } catch (err) {
    throw new Error(piErrorMessage(err, "Connexion Pi impossible."));
  }
  const res = await fetch(`${API_URL}/api/auth/pi`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessToken: auth.accessToken }),
  });
  if (!res.ok) throw new Error("Connexion impossible");
  return (await res.json()) as { token: string; user: { id: string; username: string } };
}

// Demande le scope "payments" juste avant un paiement. Le résultat sert aussi à détecter
// les paiements interrompus (onIncompletePaymentFound).
export async function requestPaymentsScope() {
  if (!window.Pi) throw new Error("Ouvrez l'application dans Pi Browser.");
  initPi();
  try {
    await window.Pi.authenticate(["username", "payments"], onIncomplete);
  } catch {
    throw new Error(PAYMENTS_DENIED_MESSAGE);
  }
}

// Demande le droit « wallet_address » UNIQUEMENT au clic sur le bouton du test de réception.
// La connexion normale ne demande que « username ».
export async function requestWalletAddress() {
  if (!window.Pi) throw new Error("Ouvrez l'application dans Pi Browser.");
  initPi();
  try {
    const auth = await window.Pi.authenticate(["username", "payments", "wallet_address"], onIncomplete);
    return auth.user.walletAddress ?? null;
  } catch (err) {
    throw new Error(piErrorMessage(err, "Impossible d'obtenir l'accès au portefeuille Pi."));
  }
}
