import { EDITEUR, LEGAL_DATE } from "../lib/legal";

const h2 = "mt-6 font-titre text-lg";
const ul = "mt-2 list-disc space-y-1 pl-5";

export default function Confidentialite() {
  return (
    <main className="mx-auto max-w-2xl px-4 pt-6 text-sm leading-relaxed text-vert-900">
      <h1 className="font-titre text-2xl">Politique de confidentialité</h1>
      <p className="mt-1 text-xs text-vert-500">Dernière mise à jour : {LEGAL_DATE}</p>

      <h2 className={h2}>1. Qui est responsable de vos données ?</h2>
      <p className="mt-2">
        L'application « {EDITEUR.appli} » est éditée par <strong>{EDITEUR.nom}</strong> ({EDITEUR.pays}), compte Pi{" "}
        <strong>{EDITEUR.piUsername}</strong>. Contact pour toute question sur vos données :{" "}
        <a href={`mailto:${EDITEUR.email}`} className="underline">{EDITEUR.email}</a>.
      </p>

      <h2 className={h2}>2. Données que nous collectons</h2>
      <ul className={ul}>
        <li><strong>Connexion avec Pi</strong> : votre nom d'utilisateur Pi et un identifiant Pi unique, fournis par Pi Network après votre accord.</li>
        <li><strong>Demande de devis</strong> : votre nom, votre numéro de téléphone, le type de meuble, les dimensions, le bois souhaité et votre description.</li>
        <li><strong>Commande et livraison</strong> : les articles commandés, le montant, et les informations de livraison que vous nous communiquez.</li>
        <li><strong>Paiements</strong> : l'identifiant du paiement Pi, la référence de transaction, le montant et l'état du paiement.</li>
        <li><strong>Notifications</strong> : les messages affichés dans la cloche de l'application.</li>
        <li><strong>Sur votre appareil</strong> : un jeton de session et le contenu de votre panier, gardés dans le stockage local de votre navigateur pour que l'application fonctionne.</li>
      </ul>

      <h2 className={h2}>3. Ce que nous ne collectons pas</h2>
      <p className="mt-2">
        Nous ne demandons et ne stockons jamais votre phrase secrète, votre clé privée ou votre mot de passe Pi. Nous
        n'utilisons ni publicité, ni outil de suivi publicitaire, ni cookie de mesure d'audience.
      </p>

      <h2 className={h2}>4. Pourquoi nous utilisons ces données</h2>
      <ul className={ul}>
        <li>vous identifier et sécuriser votre compte ;</li>
        <li>étudier votre demande de devis, vous répondre et programmer la prestation ;</li>
        <li>préparer, livrer et suivre vos commandes ;</li>
        <li>vérifier et confirmer vos paiements en Pi ;</li>
        <li>vous prévenir des étapes de vos devis et commandes ;</li>
        <li>respecter nos obligations légales et prévenir la fraude.</li>
      </ul>
      <p className="mt-2">
        Ces traitements reposent sur l'exécution de votre demande (devis, commande), votre consentement lors de la
        connexion avec Pi, et nos obligations légales.
      </p>

      <h2 className={h2}>5. Avec qui nous les partageons</h2>
      <p className="mt-2">Nous ne vendons pas vos données. Elles sont accessibles seulement à :</p>
      <ul className={ul}>
        <li>l'éditeur de l'application, pour traiter vos devis et commandes ;</li>
        <li><strong>Pi Network</strong>, pour la connexion et les paiements (selon ses propres règles) ;</li>
        <li>nos hébergeurs techniques : <strong>Render</strong> (serveur d'application, Europe) et <strong>Supabase</strong> (base de données, Europe), qui traitent les données pour notre compte ;</li>
        <li>les autorités, si la loi l'exige.</li>
      </ul>

      <h2 className={h2}>6. Combien de temps</h2>
      <p className="mt-2">
        Les données de compte sont conservées tant que vous utilisez l'application. Les devis, commandes et paiements
        sont conservés le temps nécessaire au suivi, aux éventuelles réclamations et aux obligations comptables, puis
        supprimés ou rendus anonymes. Les transactions Pi inscrites sur la blockchain sont publiques et ne peuvent pas
        être effacées par nous.
      </p>

      <h2 className={h2}>7. Vos droits</h2>
      <p className="mt-2">
        Vous pouvez demander l'accès à vos données, leur correction, leur suppression, ou vous opposer à un traitement,
        en écrivant à <a href={`mailto:${EDITEUR.email}`} className="underline">{EDITEUR.email}</a> depuis une adresse
        que vous utilisez, en indiquant votre nom d'utilisateur Pi. Nous répondons dans un délai raisonnable. Vous
        pouvez aussi saisir l'autorité de protection des données personnelles du Bénin (APDP).
      </p>

      <h2 className={h2}>8. Sécurité</h2>
      <p className="mt-2">
        Les échanges sont chiffrés (HTTPS). Les montants de paiement sont calculés et vérifiés par notre serveur, les
        clés secrètes ne sont jamais visibles dans l'application, et l'accès à la base de données est réservé au
        serveur. Aucun système n'étant infaillible, nous ne pouvons pas garantir une sécurité absolue.
      </p>

      <h2 className={h2}>9. Enfants</h2>
      <p className="mt-2">
        L'application est destinée aux personnes en âge de contracter selon la loi de leur pays, et d'utiliser Pi
        Network. Elle n'est pas destinée aux enfants.
      </p>

      <h2 className={h2}>10. Modifications</h2>
      <p className="mt-2">
        Nous pouvons mettre à jour cette politique ; la date de dernière mise à jour est indiquée en haut de la page.
      </p>

      <p className="mt-6 text-xs text-vert-500">
        Application indépendante, non affiliée à Pi Network ni approuvée par lui.
      </p>
    </main>
  );
}
