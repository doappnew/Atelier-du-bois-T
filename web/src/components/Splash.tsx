import { useEffect, useState } from "react";

// Page de bienvenue : elle s'affiche à l'ouverture de l'application puis disparaît toute seule.
export default function Splash() {
  const [phase, setPhase] = useState<"show" | "fade" | "gone">(() => {
    try {
      return sessionStorage.getItem("atelier-du-bois-bienvenue") ? "gone" : "show";
    } catch {
      return "show";
    }
  });

  useEffect(() => {
    if (phase !== "show") return;
    try {
      sessionStorage.setItem("atelier-du-bois-bienvenue", "1");
    } catch {
      /* affichée à chaque ouverture si le stockage est indisponible */
    }
    const a = setTimeout(() => setPhase("fade"), 2500);
    const b = setTimeout(() => setPhase("gone"), 3200);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
    // Exécuté une seule fois à l'ouverture : changer de phase ne doit pas annuler les minuteurs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === "gone") return null;
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-ivoire px-6 text-center transition-opacity duration-700 ${phase === "fade" ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <img src="/logo-grand.png" alt="Atelier du Bois" className="h-56 w-56" />
      <h1 className="mt-4 font-titre text-3xl text-vert-700">Bienvenue</h1>
      <p className="mt-1 text-sm text-vert-500">Meubles d'exception, savoir-faire artisanal</p>
    </div>
  );
}
