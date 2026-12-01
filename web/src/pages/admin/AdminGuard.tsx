import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../../lib/auth";

// Le serveur vérifie toujours le droit d'administration. Ceci évite seulement d'afficher des écrans inutiles.
export default function AdminGuard() {
  const { token, me } = useAuth();
  if (!token) return <p className="p-6 text-vert-500">Connectez-vous depuis l'onglet Profil.</p>;
  if (!me) return <p className="p-6 text-vert-500">Chargement…</p>;
  if (!me.isAdmin) return <p className="p-6 text-vert-500">Accès réservé à l'administrateur.</p>;
  return (
    <div className="mx-auto max-w-3xl px-4 pt-4">
      <nav className="mb-4 flex flex-wrap gap-2 text-sm">
        {[
          ["/admin", "Tableau de bord"],
          ["/admin/produits", "Produits"],
          ["/admin/devis", "Devis"],
          ["/admin/commandes", "Commandes"],
          ["/admin/reglages", "Réglages"],
        ].map(([to, label]) => (
          <Link key={to} to={to} className="rounded-full border border-pierre-300 bg-white px-3 py-1">
            {label}
          </Link>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
