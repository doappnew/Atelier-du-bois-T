import { config } from "./config.js";

const PI_API = "https://api.minepi.com/v2";

export class PiApiError extends Error {
  constructor(public status: number, public path: string, public code: string | null, message: string) {
    super(message);
  }
}

// Journalise uniquement le code HTTP et le code d'erreur Pi : jamais de clé, de jeton ni de corps complet.
async function piFetch<T>(path: string, init: RequestInit): Promise<T> {
  const res = await fetch(`${PI_API}${path}`, init);
  if (!res.ok) {
    let code: string | null = null;
    try {
      const body = (await res.json()) as { error?: unknown; error_message?: unknown };
      if (typeof body.error === "string") code = body.error.slice(0, 60);
    } catch {
      /* corps absent ou illisible */
    }
    const safePath = path.replace(/^\/payments\/[^/]+/, "/payments/:id");
    console.error(`Pi API ${init.method ?? "GET"} ${safePath} -> ${res.status}${code ? ` ${code}` : ""}`);
    throw new PiApiError(res.status, safePath, code, `Erreur API Pi ${res.status}`);
  }
  return (await res.json()) as T;
}

export interface PiUser {
  uid: string;
  username: string;
}

// Vérifie l'accessToken côté serveur : on ne fait jamais confiance au navigateur.
export function verifyAccessToken(accessToken: string) {
  return piFetch<PiUser>("/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export interface PiPayment {
  identifier: string;
  user_uid: string;
  amount: number;
  memo: string;
  metadata: Record<string, unknown>;
  status: {
    developer_approved: boolean;
    transaction_verified: boolean;
    developer_completed: boolean;
    cancelled: boolean;
    user_cancelled: boolean;
  };
  transaction: { txid: string; verified: boolean } | null;
}

const keyHeaders = () => ({
  Authorization: `Key ${config.PI_API_KEY}`,
  "Content-Type": "application/json",
});

export const getPayment = (id: string) =>
  piFetch<PiPayment>(`/payments/${encodeURIComponent(id)}`, { headers: keyHeaders() });

export const approvePayment = (id: string) =>
  piFetch<PiPayment>(`/payments/${encodeURIComponent(id)}/approve`, {
    method: "POST",
    headers: keyHeaders(),
  });

export const completePayment = (id: string, txid: string) =>
  piFetch<PiPayment>(`/payments/${encodeURIComponent(id)}/complete`, {
    method: "POST",
    headers: keyHeaders(),
    body: JSON.stringify({ txid }),
  });

// ATTENTION : la documentation consultée ne décrit pas ce point d'accès. Chemin conforme à l'API Pi
// publique (POST /payments/{id}/cancel) ; à confirmer sur le Developer Portal avant le passage en Mainnet.
export const cancelPayment = (id: string) =>
  piFetch<PiPayment>(`/payments/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
    headers: keyHeaders(),
  });

// ---------- Paiement application -> utilisateur (A2U) ----------
export interface PiA2uPayment {
  identifier: string;
  network?: string; // "Pi Network" ou "Pi Testnet"
  from_address?: string;
  to_address?: string;
  recipient?: string;
}

// Création d'un paiement A2U. La forme exacte du corps n'est pas précisée dans la documentation consultée :
// on essaie d'abord les champs à plat, puis, seulement si Pi répond 400 (rien n'a été créé), la forme { payment: {...} }.
export async function createA2uPayment(p: { amount: number; memo: string; metadata: Record<string, unknown>; uid: string }) {
  const send = (body: object) =>
    piFetch<PiA2uPayment>("/payments", { method: "POST", headers: keyHeaders(), body: JSON.stringify(body) });
  try {
    return await send(p);
  } catch (e) {
    if (e instanceof PiApiError && (e.status === 400 || e.status === 404)) return send({ payment: p });
    throw e;
  }
}
