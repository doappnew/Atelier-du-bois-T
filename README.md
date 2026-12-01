# Atelier du Bois

Boutique en ligne de meubles artisanaux en bois, payable en Pi (Pi Network).

## Structure

- `web/` : frontend React + TypeScript + Tailwind (Vite)
- `server/` : API Node + Express + TypeScript, Prisma + PostgreSQL

## Démarrage local

1. Installer Node 22 ou plus récent.
2. `npm install` à la racine.
3. Copier `.env.example` vers `server/.env` et `web/.env`, puis remplir les valeurs.
4. `npm run db:migrate -w server` pour créer les tables.
5. Deux terminaux : `npm run dev:server` et `npm run dev:web`.

Le SDK Pi ne fonctionne que dans Pi Browser. Dans Chrome, le catalogue s'affiche mais la connexion Pi est impossible.

## Règles Pi respectées

- `Pi.init` appelé avant tout autre appel du SDK, avec `sandbox` réglé par `VITE_PI_SANDBOX`.
- Le navigateur n'envoie que l'`accessToken`. Le serveur le vérifie auprès de l'API Pi.
- La clé `PI_API_KEY` reste uniquement côté serveur.
- Les montants sont toujours calculés côté serveur.

## Avancement

Étapes 1 et 3 faites (architecture, schéma de base). Prochaines : API catalogue/panier, pages, admin, paiements.

## Base de données (Supabase)

Les tables de `0001_init` ont déjà été créées dans Supabase, avec RLS activée et sans politique : seul le serveur y accède.
Avant le premier déploiement, une seule fois, il faudra marquer cette migration comme appliquée pour Prisma :
`npx prisma migrate resolve --applied 0001_init` (avec `DATABASE_URL` défini).

## Dépannage connexion Pi

La connexion n'existe que dans **Pi Browser** (le SDK Pi n'est pas disponible dans Chrome).

1. **Message d'erreur du SDK** : l'application affiche tel quel le message renvoyé par Pi. Notez-le, c'est l'indice principal.
2. **Domaine non vérifié** : dans le Developer Portal, l'adresse de l'app doit être celle de Render et le fichier `/validation-key.txt` doit répondre avec la clé de Pi (variable `PI_VALIDATION_KEY`). Si la variable est vide, l'adresse répond 404.
3. **En-têtes de sécurité** : ils sont désactivés par défaut. Si vous les activez avec `STRICT_HEADERS=1` et que la connexion échoue, remettez la variable à vide et redéployez.
4. **Sandbox** : `VITE_PI_SANDBOX` ne doit valoir `true` que si vous testez avec le mode Sandbox ; sinon laissez vide.
5. **Droit de paiement** : la connexion ne demande que `username`. Le droit `payments` est demandé juste avant de payer ; s'il est refusé, le message « Les paiements Pi ne sont pas activés pour votre compte ou ont été refusés. » s'affiche.
6. **Serveur endormi** (offre gratuite Render) : la première requête peut prendre environ 50 secondes.

## Avant le lancement public (à ne pas oublier)

- **Accès développeur** : `server/src/dev.ts` et la variable `DEV_ACCESS_CODE` sont réservés au développement. Il est désactivé tant que `DEV_ACCESS_CODE` est vide. Avant l'ouverture au public : vider `DEV_ACCESS_CODE` dans Render, puis supprimer le fichier `server/src/dev.ts`, son branchement dans `server/src/index.ts` et le bouton correspondant dans la page Profil.
- **Paiements** : remplacer les prix de test, régler `PI_MAX_PAYMENT`, vérifier le point d'annulation Pi (non documenté dans les pages consultées) et passer `VITE_PI_NETWORK` au Mainnet.
- **Pages légales** : `/confidentialite` et `/conditions` sont des modèles à faire relire.
- **Tests** : `npm test` lance les tests des routes de paiement (propriétaire, montant, idempotence, plafond de test).

## Tests Testnet

- **Test de paiement (U2A)** : facultatif, ouvert à tous les comptes, depuis Profil. Il utilise le paiement existant (commande d'essai de l'article le moins cher, en retrait). Plafond de montant : `PI_MAX_PAYMENT`.
- **Test de réception (A2U)** : l'application envoie un petit montant de test à **5 pionniers maximum**, un seul envoi par compte. Il n'existe que si `TESTNET_PAYOUT=1` **et** `PI_WALLET_SEED` sont renseignés dans Render ; sinon la route répond « Indisponible ».
  - `TESTNET_PAYOUT_AMOUNT` : montant envoyé (0,1 par défaut, jamais plus de 1).
  - `PI_WALLET_SEED` : clé secrète du portefeuille de l'application (commence par `S`). **À saisir uniquement dans Render, jamais dans le code, le dépôt ou une conversation.**
  - L'envoi n'est fait que si Pi indique le réseau « Pi Testnet » ; sinon le paiement est annulé.
- **Clôture** : Administration → Tests Testnet → « Clôturer les tests » retire tous les boutons et messages pour tout le monde.
