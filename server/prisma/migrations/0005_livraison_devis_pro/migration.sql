-- Adresse de livraison sur les commandes et les devis
ALTER TABLE "orders" ADD COLUMN "deliveryName" TEXT, ADD COLUMN "deliveryPhone" TEXT, ADD COLUMN "deliveryCity" TEXT,
  ADD COLUMN "deliveryAddress" TEXT, ADD COLUMN "deliveryNote" TEXT, ADD COLUMN "deliveryLat" DOUBLE PRECISION, ADD COLUMN "deliveryLng" DOUBLE PRECISION;

ALTER TABLE "quote_requests" ADD COLUMN "deliveryMode" "DeliveryMode", ADD COLUMN "deliveryName" TEXT, ADD COLUMN "deliveryPhone" TEXT,
  ADD COLUMN "deliveryCity" TEXT, ADD COLUMN "deliveryAddress" TEXT, ADD COLUMN "deliveryNote" TEXT,
  ADD COLUMN "deliveryLat" DOUBLE PRECISION, ADD COLUMN "deliveryLng" DOUBLE PRECISION;

-- Devis professionnel : numéro, lignes détaillées, délai, validité, garantie
CREATE SEQUENCE "quote_number_seq" START 1;
ALTER TABLE "quote_requests" ADD COLUMN "quoteNumber" TEXT, ADD COLUMN "quoteLines" JSONB, ADD COLUMN "quoteDelayDays" INTEGER,
  ADD COLUMN "quoteValidUntil" TIMESTAMP(3), ADD COLUMN "quoteWood" TEXT, ADD COLUMN "quoteFinish" TEXT,
  ADD COLUMN "quoteDimensions" TEXT, ADD COLUMN "quoteWarranty" TEXT, ADD COLUMN "quoteNotes" TEXT;
CREATE UNIQUE INDEX "quote_requests_quoteNumber_key" ON "quote_requests"("quoteNumber");
