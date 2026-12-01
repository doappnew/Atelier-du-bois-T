-- Paiements Pi (utilisateur vers application) : préparation côté serveur puis approbation/finalisation.
ALTER TABLE "payments" ADD COLUMN "userId" TEXT;
ALTER TABLE "payments" ADD COLUMN "completedAt" TIMESTAMP(3);
ALTER TABLE "payments" ALTER COLUMN "piPaymentId" DROP NOT NULL;
ALTER TABLE "payments" ADD CONSTRAINT "payments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "payments_userId_idx" ON "payments"("userId");

-- Empreinte du panier : permet de réutiliser une préparation identique non démarrée.
ALTER TABLE "orders" ADD COLUMN "cartKey" TEXT;

-- Journal : une ligne par appel à l'API Pi (code HTTP et code d'erreur Pi seulement, jamais de clé).
CREATE TABLE "pi_transactions" (
  "id" TEXT NOT NULL,
  "paymentId" TEXT,
  "piPaymentId" TEXT,
  "action" TEXT NOT NULL,
  "httpStatus" INTEGER,
  "piErrorCode" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "pi_transactions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "pi_transactions_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "pi_transactions_paymentId_idx" ON "pi_transactions"("paymentId");
CREATE INDEX "pi_transactions_piPaymentId_idx" ON "pi_transactions"("piPaymentId");
ALTER TABLE "pi_transactions" ENABLE ROW LEVEL SECURITY;
