export default function Confidentialite() {
  return (
    <main className="mx-auto max-w-2xl px-4 pt-6 text-sm leading-relaxed text-vert-900">
      <h1 className="font-titre text-2xl">Politique de confidentialité</h1>
      <p className="mt-2 rounded-lg bg-pierre-100 p-3 text-xs">
        Modèle à faire relire et compléter (identité de l'éditeur, contact, durées exactes) avant le lancement public.
      </p>

      <h2 className="mt-5 font-titre text-lg">Données collectées</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>Votre nom d'utilisateur Pi et un identifiant Pi, reçus lors de la connexion avec Pi.</li>
        <li>Pour une demande de devis : votre nom, votre téléphone, le type de meuble, les dimensions, le bois souhaité et votre description.</li>
        <li>Pour une commande : les articles, le montant, et les informations de livraison que vous nous indiquez.</li>
        <li>Les références de vos paiements Pi (identifiant de paiement, transaction, montant, état).</li>
      </ul>

      <h2 className="mt-5 font-titre text-lg">Pourquoi</h2>
      <p className="mt-2">
        Ces données servent uniquement à vous identifier, établir et suivre vos devis, préparer et livrer vos commandes,
        confirmer vos paiements et vous envoyer des notifications dans l'application.
      </p>

      <h2 className="mt-5 font-titre text-lg">Ce que nous ne collectons pas</h2>
      <p className="mt-2">
        Nous ne demandons jamais votre phrase secrète ni votre clé privée Pi, et ne les stockons pas.
      </p>

      <h2 className="mt-5 font-titre text-lg">Partage et conservation</h2>
      <p className="mt-2">
        Vos données ne sont pas vendues. Elles sont hébergées chez nos prestataires techniques et partagées avec Pi
        Network uniquement pour la connexion et les paiements. Elles sont conservées le temps nécessaire au suivi de
        vos commandes et aux obligations légales.
      </p>

      <h2 className="mt-5 font-titre text-lg">Vos droits</h2>
      <p className="mt-2">
        Vous pouvez demander l'accès, la correction ou la suppression de vos données en contactant l'atelier.
      </p>
    </main>
  );
}
