import { NON_AFFILIATION } from "../components/Footer";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { PaymentTestBlock, ReceptionTestBlock } from "../components/TestnetBlocks";
import { useAuth } from "../lib/auth";
import { useTestnetStatus } from "../lib/testnet";

export default function Profil() {
  const { token, me, login, devLogin, logout } = useAuth();
  const [error, setError] = useState("");
  const { status: testStatus, refresh: refreshTest } = useTestnetStatus(token);
  const [devEnabled, setDevEnabled] = useState(false);
  const [showDev, setShowDev] = useState(false);
  const [code, setCode] = useState("");

  useEffect(() => {
    api<{ enabled: boolean }>("/api/dev/enabled")
      .then((r) => setDevEnabled(r.enabled))
      .catch(() => {});
  }, []);

  const btn = "block w-full rounded-lg px-4 py-3 text-center";

  return (
    <main className="mx-auto max-w-xl px-4 pt-6">
      <h1 className="font-titre text-2xl">Profil</h1>

      {!token && (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-vert-500">Connectez-vous avec votre compte Pi, c'est la seule connexion.</p>
          <button
            onClick={() => login().catch((e: unknown) => setError(e instanceof Error && e.message ? e.message : "Connexion Pi impossible. Ouvrez l'application dans Pi Browser."))}
            className={`${btn} bg-vert-700 text-ivoire`}
          >
            Se connecter avec Pi
          </button>
          <p className="text-center text-xs text-vert-500">{NON_AFFILIATION}</p>
        </div>
      )}

      {token && (
        <div className="mt-4 space-y-3">
          <p className="rounded-xl bg-pierre-100 p-4 text-sm">
            Connecté : <strong>{me?.username ?? "…"}</strong>
            {me?.isAdmin && <span className="ml-2 rounded-full bg-vert-700 px-2 py-0.5 text-xs text-ivoire">Administrateur</span>}
          </p>
          {me?.isAdmin && (
            <Link to="/admin" className={`${btn} bg-piVert text-white`}>
              Administration
            </Link>
          )}
          <Link to="/mes-devis" className={`${btn} border border-pierre-300 bg-white`}>
            Mes devis
          </Link>
          <Link to="/mes-commandes" className={`${btn} border border-pierre-300 bg-white`}>
            Mes commandes
          </Link>
          <ReceptionTestBlock token={token} status={testStatus} refresh={refreshTest} />
          <PaymentTestBlock token={token} username={me?.username ?? "pionnier"} status={testStatus} />
          <button onClick={logout} className={`${btn} border border-pierre-300`}>
            Se déconnecter
          </button>
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}

      {/* ACCÈS DÉVELOPPEUR TEMPORAIRE : visible seulement si le serveur l'active. À supprimer en fin de développement. */}
      {devEnabled && !token && (
        <div className="mt-8 rounded-xl border border-dashed border-vert-500 p-4 text-sm">
          <button onClick={() => setShowDev((v) => !v)} className="font-medium text-vert-700">
            Accès développeur
          </button>
          {showDev && (
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                devLogin(code).catch((err: Error) => setError(err.message));
              }}
            >
              <input
                type="password"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Code développeur"
                className="flex-1 rounded-lg border border-pierre-300 px-3 py-2"
              />
              <button className="rounded-lg bg-vert-700 px-4 text-ivoire">Entrer</button>
            </form>
          )}
        </div>
      )}
    </main>
  );
}
