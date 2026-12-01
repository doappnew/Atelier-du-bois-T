import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useTestnetStatus } from "../lib/testnet";

// Bannière d'accueil : visible seulement tant que le test de réception est proposé à cet utilisateur.
export default function TestnetBanner() {
  const { token } = useAuth();
  const { status } = useTestnetStatus(token);
  if (!status?.available) return null;
  return (
    <Link to="/profil" className="mt-3 block rounded-xl border border-or bg-white p-3 text-sm text-vert-900">
      <strong>Test Testnet :</strong> cinq pionniers peuvent recevoir un petit envoi de test. Ouvrez Profil pour participer.
    </Link>
  );
}
