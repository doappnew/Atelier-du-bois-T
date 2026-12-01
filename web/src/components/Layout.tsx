import { Link, NavLink, Outlet } from "react-router-dom";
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
  return (
    <div className="min-h-screen pb-20">
      <header className="sticky top-0 z-10 border-b border-beige-300 bg-creme/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-titre text-xl text-brun-700">
            <img src="/logo.png" alt="" className="h-10 w-10 rounded-full" />
            Atelier du Bois
          </Link>
          <div className="flex items-center gap-2">
            <Bell />
            <Link to="/panier" className="relative rounded-full bg-beige-100 px-3 py-1 text-sm text-brun-700">
              Panier
              {count > 0 && (
                <span className="ml-2 rounded-full bg-brun-700 px-2 py-0.5 text-xs text-creme">{count}</span>
              )}
            </Link>
          </div>
        </div>
      </header>
      <Outlet />
      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-beige-300 bg-creme">
        <div className="mx-auto flex max-w-5xl">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `flex-1 py-3 text-center text-sm ${isActive ? "font-semibold text-brun-900" : "text-brun-500"}`
              }
            >
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
