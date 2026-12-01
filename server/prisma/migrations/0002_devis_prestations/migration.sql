-- Prestations sur devis : frais de devis payés, devis envoyé, acceptation et paiement, programmation.
-- Les tables quote_requests et payments étaient vides au moment de cette migration.

ALTER TABLE "products" ADD COLUMN "forShop" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "products" ADD COLUMN "forService" BOOLEAN NOT NULL DEFAULT true;

CREATE TYPE "PaymentKind" AS ENUM ('ORDER', 'QUOTE_FEE', 'QUOTE_SERVICE');

ALTER TABLE "quote_requests" DROP COLUMN "status";
DROP TYPE "QuoteStatus";
CREATE TYPE "QuoteStatus" AS ENUM ('AWAITING_FEE', 'SUBMITTED', 'QUOTE_SENT', 'REFUSED', 'PAID', 'SCHEDULED', 'COMPLETED', 'CANCELLED');

ALTER TABLE "quote_requests" ADD COLUMN "status" "QuoteStatus" NOT NULL DEFAULT 'AWAITING_FEE';
ALTER TABLE "quote_requests" ADD COLUMN "productId" TEXT;
ALTER TABLE "quote_requests" ADD COLUMN "feePi" DECIMAL(18,7) NOT NULL;
ALTER TABLE "quote_requests" ADD COLUMN "quoteAmountPi" DECIMAL(18,7);
ALTER TABLE "quote_requests" ADD COLUMN "quoteDetails" TEXT;
ALTER TABLE "quote_requests" ADD COLUMN "quoteSentAt" TIMESTAMP(3);
ALTER TABLE "quote_requests" ADD COLUMN "scheduledFor" TIMESTAMP(3);
ALTER TABLE "quote_requests" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "quote_requests" ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "quote_requests" DROP CONSTRAINT "quote_requests_userId_fkey";
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "quote_requests_status_idx" ON "quote_requests"("status");
CREATE INDEX "quote_requests_userId_idx" ON "quote_requests"("userId");

ALTER TABLE "payments" ADD COLUMN "kind" "PaymentKind" NOT NULL DEFAULT 'ORDER';
ALTER TABLE "payments" ADD COLUMN "quoteRequestId" TEXT;
ALTER TABLE "payments" ALTER COLUMN "orderId" DROP NOT NULL;
ALTER TABLE "payments" ADD CONSTRAINT "payments_quoteRequestId_fkey" FOREIGN KEY ("quoteRequestId") REFERENCES "quote_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payments" ADD CONSTRAINT "payments_one_target_chk" CHECK (("orderId" IS NOT NULL) <> ("quoteRequestId" IS NOT NULL));
CREATE INDEX "payments_quoteRequestId_idx" ON "payments"("quoteRequestId");
