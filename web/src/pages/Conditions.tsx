import { EDITEUR, LEGAL_DATE } from "../lib/legal";

const h2 = "mt-6 font-titre text-lg";
const ul = "mt-2 list-disc space-y-1 pl-5";

export default function Conditions() {
  return (
    <main className="mx-auto max-w-2xl px-4 pt-6 text-sm leading-relaxed text-vert-900">
      <h1 className="font-titre text-2xl">Conditions d'utilisation</h1>
      <p className="mt-1 text-xs text-vert-500">Dernière mise à jour : {LEGAL_DATE}</p>

      <h2 className={h2}>1. L'éditeur</h2>
      <p className="mt-2">
        « {EDITEUR.appli} » est éditée par <strong>{EDITEUR.nom}</strong> ({EDITEUR.pays}), compte Pi{" "}
        <strong>{EDITEUR.piUsername}</strong>, joignable à{" "}
        <a href={`mailto:${EDITEUR.email}`} className="underline">{EDITEUR.email}</a>. L'application est indépendante :
        elle n'est pas affiliée à Pi Network et n'est pas approuvée par lui.
      </p>

      <h2 className={h2}>2. Objet</h2>
      <p className="mt-2">
        L'application permet de découvrir du mobilier artisanal en bois, d'acheter directement des produits à prix
        affiché (Boutique) et de demander des prestations sur mesure sur devis (Accueil).
      </p>

      <h2 className={h2}>3. Accès et compte</h2>
      <ul className={ul}>
        <li>La connexion se fait uniquement avec votre compte Pi, dans Pi Browser.</li>
        <li>Vous êtes responsable de la sécurité de votre compte Pi. Ne communiquez jamais votre phrase secrète : nous ne la demandons jamais.</li>
        <li>Les informations que vous fournissez (nom, téléphone, livraison) doivent être exactes.</li>
        <li>Nous pouvons suspendre l'accès en cas d'abus ou de fraude.</li>
      </ul>

      <h2 className={h2}>4. Boutique : achat direct</h2>
      <p className="mt-2">
        Les prix sont affichés en Pi (π). Le montant à payer est toujours recalculé par notre serveur au moment du
        paiement. La commande est validée une fois le paiement confirmé. Les photos sont indicatives : le bois étant
        un matériau naturel, des variations de teinte et de veinage sont normales.
      </p>

      <h2 className={h2}>5. Prestations sur devis</h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>Vous décrivez votre besoin et réglez des <strong>frais de devis</strong> en Pi.</li>
        <li>Ces frais rémunèrent l'étude de votre demande ; ils ne sont pas remboursés, que le devis soit accepté ou refusé, sauf si nous ne pouvons pas établir de devis.</li>
        <li>Nous vous envoyons un devis avec le montant et le détail de la prestation.</li>
        <li>Vous pouvez le payer en Pi (ce qui vaut acceptation) ou le refuser.</li>
        <li>Après paiement, nous programmons la prestation et vous prévenons par notification.</li>
      </ol>
      <p className="mt-2">
        Une prestation sur mesure est réalisée selon vos spécifications ; elle ne peut pas être annulée une fois la
        fabrication commencée.
      </p>

      <h2 className={h2}>6. Paiements en Pi</h2>
      <ul className={ul}>
        <li>Les paiements passent par le portefeuille Pi et sont confirmés par la blockchain Pi.</li>
        <li><strong>Phase de test</strong> : tant que l'application indique « Pi Testnet », les paiements ont lieu sur le réseau de test, ils n'ont pas de valeur réelle, et un montant maximal par paiement s'applique.</li>
        <li>Une transaction confirmée sur la blockchain ne peut pas être annulée techniquement ; un éventuel remboursement relève d'un accord avec l'éditeur.</li>
        <li>La valeur du Pi peut varier. Nous ne garantissons aucune valeur de change.</li>
      </ul>

      <h2 className={h2}>7. Livraison</h2>
      <p className="mt-2">
        Les modalités, frais et délais de livraison ou de retrait sont précisés lors de la commande ou dans le devis.
        Les délais sont donnés à titre indicatif.
      </p>

      <h2 className={h2}>8. Retours et réclamations</h2>
      <p className="mt-2">
        Pour un produit de la Boutique reçu endommagé ou non conforme, écrivez-nous dans les 7 jours suivant la
        réception, avec des photos, à <a href={`mailto:${EDITEUR.email}`} className="underline">{EDITEUR.email}</a>.
        Nous proposerons une réparation, un échange ou un remboursement selon le cas.
      </p>

      <h2 className={h2}>9. Propriété intellectuelle</h2>
      <p className="mt-2">
        Le nom, le logo, les textes, les photos et les modèles présentés appartiennent à l'éditeur ou sont utilisés
        avec autorisation. Toute reproduction sans accord est interdite.
      </p>

      <h2 className={h2}>10. Responsabilité</h2>
      <p className="mt-2">
        Nous faisons de notre mieux pour que l'application soit disponible et exacte, sans garantie d'absence
        d'interruption. Nous ne sommes pas responsables des défaillances de Pi Network, de Pi Browser, du portefeuille
        ou de la blockchain, ni des pertes liées à une mauvaise protection de votre compte Pi.
      </p>

      <h2 className={h2}>11. Données personnelles</h2>
      <p className="mt-2">
        Le traitement de vos données est décrit dans la{" "}
        <a href="/confidentialite" className="underline">politique de confidentialité</a>.
      </p>

      <h2 className={h2}>12. Droit applicable</h2>
      <p className="mt-2">
        Ces conditions sont régies par le droit béninois. En cas de litige, nous cherchons d'abord une solution à
        l'amiable ; à défaut, les tribunaux compétents du Bénin sont saisis.
      </p>

      <h2 className={h2}>13. Modifications</h2>
      <p className="mt-2">
        Nous pouvons modifier ces conditions ; la version en vigueur est celle affichée ici, avec sa date de mise à
        jour.
      </p>
    </main>
  );
}
