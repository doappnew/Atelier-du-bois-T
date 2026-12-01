import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Accueil from "./pages/Accueil";
import Boutique from "./pages/Boutique";
import DevisNouveau from "./pages/DevisNouveau";
import MesDevis from "./pages/MesDevis";
import Panier from "./pages/Panier";
import Produit from "./pages/Produit";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Accueil />} />
        <Route path="/boutique" element={<Boutique />} />
        <Route path="/catalogue" element={<Navigate to="/boutique" replace />} />
        <Route path="/devis/nouveau" element={<DevisNouveau />} />
        <Route path="/mes-devis" element={<MesDevis />} />
        <Route path="/produit/:slug" element={<Produit />} />
        <Route path="/panier" element={<Panier />} />
        <Route path="*" element={<p className="p-6 text-brun-500">Page introuvable.</p>} />
      </Route>
    </Routes>
  );
}
