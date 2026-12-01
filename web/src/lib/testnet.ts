import { useCallback, useEffect, useState } from "react";
import { apiAuth } from "./api";

export interface TestnetStatus {
  available: boolean; // le test de réception est proposé à cet utilisateur
  received: boolean; // il a déjà reçu son envoi
  closed: boolean; // l'administrateur a clôturé les tests
}

export function useTestnetStatus(token: string | null) {
  const [status, setStatus] = useState<TestnetStatus | null>(null);
  const refresh = useCallback(() => {
    if (!token) return setStatus(null);
    apiAuth<TestnetStatus>("/api/testnet-status", token)
      .then(setStatus)
      .catch(() => setStatus(null));
  }, [token]);
  useEffect(refresh, [refresh]);
  return { status, refresh };
}
