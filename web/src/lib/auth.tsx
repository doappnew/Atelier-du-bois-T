import { createContext, useContext, useState, type ReactNode } from "react";
import { loginWithPi } from "./pi";

interface AuthValue {
  token: string | null;
  username: string | null;
  login: () => Promise<void>;
  logout: () => void;
}

const KEY = "atelier-du-bois-session";
const Ctx = createContext<AuthValue | null>(null);

function load(): { token: string; username: string } | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(load);

  const value: AuthValue = {
    token: session?.token ?? null,
    username: session?.username ?? null,
    login: async () => {
      const r = await loginWithPi();
      const s = { token: r.token, username: r.user.username };
      setSession(s);
      try {
        localStorage.setItem(KEY, JSON.stringify(s));
      } catch {
        /* session gardée en mémoire seulement */
      }
    },
    logout: () => {
      setSession(null);
      try {
        localStorage.removeItem(KEY);
      } catch {
        /* rien à faire */
      }
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth hors AuthProvider");
  return v;
}
