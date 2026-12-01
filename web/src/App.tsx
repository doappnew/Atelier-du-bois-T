import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Accueil from "./pages/Accueil";
import Catalogue from "./pages/Catalogue";
import Panier from "./pages/Panier";
import Produit from "./pages/Produit";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Accueil />} />
        <Route path="/catalogue" element={<Catalogue />} />
        <Route path="/produit/:slug" element={<Produit />} />
        <Route path="/panier" element={<Panier />} />
        <Route path="*" element={<p className="p-6 text-brun-500">Page introuvable.</p>} />
      </Route>
    </Routes>
  );
}
