import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useCart } from "../lib/cart";
import Bell from "./Bell";
import Footer from "./Footer";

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
  const [navVisible, setNavVisible] = useState(true);

  // La barre du bas se cache quand on descend dans la page et revient quand on remonte.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y < 40 || y - last < -8) setNavVisible(true);
      else if (y - last > 8) setNavVisible(false);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div className="min-h-screen pb-20">
      <header
        className="sticky top-0 z-10 border-b-2 border-or bg-vert-900 text-ivoire shadow-md"
        style={{
          backgroundImage:
            "repeating-linear-gradient(100deg, rgba(255,255,255,0.035) 0px, rgba(255,255,255,0.035) 2px, transparent 2px, transparent 11px), linear-gradient(135deg, #14302a 0%, #1f4a3c 60%, #14302a 100%)",
        }}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <img src="/logo.png" alt="" className="h-10 w-10 shrink-0 rounded-full ring-2 ring-or" />
            <span className="min-w-0 leading-tight">
              <span className="block whitespace-nowrap font-titre text-base">
                Atelier <em className="text-or">du</em> Bois
              </span>
              <span className="block whitespace-nowrap text-[9px] uppercase tracking-wider text-pierre-300">
                Savoir-faire artisanal
              </span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <Bell />
            <button
              onClick={() => (token ? navigate("/profil") : login().catch(() => navigate("/profil")))}
              className="max-w-[7rem] truncate rounded-full bg-or px-2.5 py-1.5 text-xs font-semibold text-vert-900"
            >
              {token ? `π ${me?.username ?? "…"}` : "Se connecter"}
            </button>
          </div>
        </div>
      </header>
      <Outlet />
      <Footer />
      <nav
        className={`fixed inset-x-0 bottom-0 z-10 border-t border-pierre-300 bg-ivoire transition-transform duration-300 ${navVisible ? "translate-y-0" : "translate-y-full"}`}
      >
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
