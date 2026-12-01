import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useCart } from "../lib/cart";
import Bell from "./Bell";

const tabs = [
  { to: "/", label: "Accueil", end: true },
  { to: "/boutique", label: "Boutique", end: false },
  { to: "/mes-devis", label: "Mes devis", end: false },
  { to: "/panier", label: "Panier", end: false },
  { to: "/profil", label: "Profil", end: false },
];

export default function Layout() {
  const { count } = useCart();
  const { token, me, login } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen pb-20">
      <header className="sticky top-0 z-10 border-b border-pierre-300 bg-ivoire/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-titre text-xl text-vert-700">
            <img src="/logo.png" alt="" className="h-10 w-10 rounded-full" />
            Atelier du Bois
          </Link>
          <div className="flex items-center gap-2">
            <Bell />
            <button
              onClick={() => (token ? navigate("/profil") : login().catch(() => navigate("/profil")))}
              className="max-w-[9rem] truncate rounded-full bg-vert-700 px-3 py-1 text-sm text-ivoire"
            >
              {token ? `π ${me?.username ?? "…"}` : "Se connecter"}
            </button>
          </div>
        </div>
      </header>
      <Outlet />
      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-pierre-300 bg-ivoire">
        <div className="mx-auto flex max-w-5xl">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `flex-1 py-3 text-center text-sm ${isActive ? "font-semibold text-vert-900" : "text-vert-500"}`
              }
            >
              {t.label}
              {t.to === "/panier" && count > 0 && (
                <span className="ml-1 rounded-full bg-vert-700 px-1.5 text-xs text-ivoire">{count}</span>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
