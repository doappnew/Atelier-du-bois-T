import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.string().default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, "JWT_SECRET doit faire au moins 32 caractères"),
  PI_API_KEY: z.string().min(1),
  CLIENT_ORIGIN: z.string().min(1),
  PI_VALIDATION_KEY: z.string().default(""),
  // Accès développeur temporaire : vide = désactivé (valeur par défaut).
  DEV_ACCESS_CODE: z.string().default(""),
  // En-têtes de sécurité stricts (CSP) : actifs seulement si STRICT_HEADERS=1. Par défaut : désactivés.
  // Texte du réseau affiché sur les reçus (Pi Testnet jusqu'au passage en Mainnet).
  PI_NETWORK_LABEL: z.string().default("Pi Testnet"),
  // Test de réception Testnet (A2U) : actif seulement si TESTNET_PAYOUT=1 et PI_WALLET_SEED renseignée.
  TESTNET_PAYOUT: z.string().default(""),
  TESTNET_PAYOUT_AMOUNT: z.coerce.number().positive().default(0.1),
  // Secret du portefeuille de l'application : variable Render uniquement, jamais journalisée.
  PI_WALLET_SEED: z.string().default(""),
  STRICT_HEADERS: z.string().default(""),
  // Plafond d'un paiement pendant la phase de test, en Pi.
  PI_MAX_PAYMENT: z.coerce.number().positive().default(10),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Configuration invalide :", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = parsed.data;
