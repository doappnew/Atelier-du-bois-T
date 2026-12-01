import { Link } from "react-router-dom";

export const NON_AFFILIATION =
  "Application indépendante, non affiliée à Pi Network ni approuvée par lui.";

export default function Footer() {
  return (
    <footer className="mx-auto mt-10 max-w-3xl px-4 pb-6 text-center text-xs text-vert-500">
      <p>
        <Link to="/confidentialite" className="underline">Confidentialité</Link>
        {" · "}
        <Link to="/conditions" className="underline">Conditions d'utilisation</Link>
      </p>
      <p className="mt-2">{NON_AFFILIATION}</p>
    </footer>
  );
}
