export default function Conditions() {
  return (
    <main className="mx-auto max-w-2xl px-4 pt-6 text-sm leading-relaxed text-vert-900">
      <h1 className="font-titre text-2xl">Conditions d'utilisation</h1>
      <p className="mt-2 rounded-lg bg-pierre-100 p-3 text-xs">
        Modèle à faire relire par un professionnel du droit avant le lancement public.
      </p>

      <h2 className="mt-5 font-titre text-lg">Service</h2>
      <p className="mt-2">
        Atelier du Bois propose du mobilier artisanal en bois : achat direct dans la boutique et prestations sur devis.
      </p>

      <h2 className="mt-5 font-titre text-lg">Devis</h2>
      <p className="mt-2">
        Une demande de devis donne lieu au paiement de frais de devis en Pi. Le menuisier envoie ensuite un devis avec
        un montant. Vous pouvez le payer ou le refuser ; la prestation est programmée après paiement.
      </p>

      <h2 className="mt-5 font-titre text-lg">Paiements en Pi</h2>
      <p className="mt-2">
        Les montants sont calculés par le serveur. Pendant la phase de test, les paiements ont lieu sur Pi Testnet,
        avec un montant maximal par paiement. Les paiements sont effectués via le portefeuille Pi ; une fois confirmée
        sur la blockchain, une transaction ne peut pas être annulée par l'application.
      </p>

      <h2 className="mt-5 font-titre text-lg">Livraison et retours</h2>
      <p className="mt-2">
        Les délais et modalités de livraison sont précisés lors de la commande ou dans le devis. Les conditions de
        retour et de remboursement seront précisées avant l'ouverture au public.
      </p>

      <h2 className="mt-5 font-titre text-lg">Responsabilité</h2>
      <p className="mt-2">
        Cette application est indépendante : elle n'est pas affiliée à Pi Network et n'est pas approuvée par lui.
      </p>
    </main>
  );
}
