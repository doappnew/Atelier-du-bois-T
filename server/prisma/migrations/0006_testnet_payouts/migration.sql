-- Test de réception Testnet (A2U) : un seul envoi par compte, limité à 5 pionniers.
CREATE TYPE "PayoutStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED');

CREATE TABLE "testnet_payouts" (
  "userId" TEXT NOT NULL,
  "amount" DECIMAL(20,7) NOT NULL,
  "piPaymentId" TEXT,
  "txid" TEXT,
  "status" "PayoutStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "testnet_payouts_pkey" PRIMARY KEY ("userId"),
  CONSTRAINT "testnet_payouts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "testnet_payouts" ENABLE ROW LEVEL SECURITY;
