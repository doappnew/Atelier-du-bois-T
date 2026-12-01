import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Splash from "./components/Splash";
import Accueil from "./pages/Accueil";
import Conditions from "./pages/Conditions";
import Confidentialite from "./pages/Confidentialite";
import Boutique from "./pages/Boutique";
import Profil from "./pages/Profil";
import AdminGuard from "./pages/admin/AdminGuard";
import AdminHome from "./pages/admin/AdminHome";
import AdminProduits from "./pages/admin/AdminProduits";
import AdminCommandes from "./pages/admin/AdminCommandes";
import AdminTests from "./pages/admin/AdminTests";
import AdminDevis from "./pages/admin/AdminDevis";
import AdminReglages from "./pages/admin/AdminReglages";
import DevisNouveau from "./pages/DevisNouveau";
import MesCommandes from "./pages/MesCommandes";
import MesDevis from "./pages/MesDevis";
import Panier from "./pages/Panier";
import Produit from "./pages/Produit";

export default function App() {
  return (
    <>
    <Splash />
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Accueil />} />
        <Route path="/boutique" element={<Boutique />} />
        <Route path="/catalogue" element={<Navigate to="/boutique" replace />} />
        <Route path="/devis/nouveau" element={<DevisNouveau />} />
        <Route path="/mes-devis" element={<MesDevis />} />
        <Route path="/mes-commandes" element={<MesCommandes />} />
        <Route path="/profil" element={<Profil />} />
        <Route path="/admin" element={<AdminGuard />}>
          <Route index element={<AdminHome />} />
          <Route path="produits" element={<AdminProduits />} />
          <Route path="devis" element={<AdminDevis />} />
          <Route path="commandes" element={<AdminCommandes />} />
          <Route path="tests" element={<AdminTests />} />
          <Route path="reglages" element={<AdminReglages />} />
        </Route>
        <Route path="/produit/:slug" element={<Produit />} />
        <Route path="/confidentialite" element={<Confidentialite />} />
        <Route path="/conditions" element={<Conditions />} />
        <Route path="/panier" element={<Panier />} />
        <Route path="*" element={<p className="p-6 text-vert-500">Page introuvable.</p>} />
      </Route>
    </Routes>
    </>
  );
}
