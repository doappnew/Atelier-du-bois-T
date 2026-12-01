import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { apiAuth, type Me } from "./api";
import { API_URL, loginWithPi } from "./pi";
import { resolveIncomplete } from "./pay";

interface AuthValue {
  token: string | null;
  me: Me | null;
  login: () => Promise<void>;
  devLogin: (code: string) => Promise<void>;
  logout: () => void;
}

const KEY = "atelier-du-bois-session";
const Ctx = createContext<AuthValue | null>(null);

function loadToken(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(loadToken);
  const [me, setMe] = useState<Me | null>(null);

  const save = (t: string | null) => {
    setToken(t);
    try {
      if (t) localStorage.setItem(KEY, t);
      else localStorage.removeItem(KEY);
    } catch {
      /* session gardée en mémoire seulement */
    }
  };

  const logout = useCallback(() => {
    save(null);
    setMe(null);
  }, []);

  // Le profil (et le droit d'administration) vient toujours du serveur.
  useEffect(() => {
    if (!token) return;
    apiAuth<Me>("/api/me", token)
      .then(setMe)
      .catch(() => logout());
  }, [token, logout]);

  const value: AuthValue = {
    token,
    me,
    login: async () => {
      const r = await loginWithPi();
      save(r.token);
      void resolveIncomplete(r.token);
    },
    devLogin: async (code: string) => {
      const res = await fetch(`${API_URL}/api/dev/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const body = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
      if (!res.ok || !body.token) throw new Error(body.error ?? "Accès refusé");
      save(body.token);
    },
    logout,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth hors AuthProvider");
  return v;
}
