-- CreateTable
CREATE TABLE "affiliate_links" (
    "id" TEXT NOT NULL,
    "affiliate_id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "referral_code" TEXT NOT NULL,
    "clicks_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "affiliate_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "affiliate_payouts" (
    "id" TEXT NOT NULL,
    "affiliate_id" TEXT NOT NULL,
    "requested_amount_kobo" BIGINT NOT NULL,
    "transfer_fee_kobo" BIGINT NOT NULL DEFAULT 0,
    "stamp_duty_kobo" BIGINT NOT NULL DEFAULT 0,
    "net_disbursed_kobo" BIGINT NOT NULL,
    "bank_name" TEXT NOT NULL,
    "account_number" TEXT NOT NULL,
    "account_name" TEXT NOT NULL,
    "transfer_reference" TEXT,
    "status" "PayoutStatus" NOT NULL DEFAULT 'PENDING',
    "failure_reason" TEXT,
    "processed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "affiliate_payouts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "affiliate_links_referral_code_key" ON "affiliate_links"("referral_code");

-- CreateIndex
CREATE INDEX "affiliate_links_event_id_idx" ON "affiliate_links"("event_id");

-- CreateIndex
CREATE UNIQUE INDEX "affiliate_links_affiliate_id_event_id_key" ON "affiliate_links"("affiliate_id", "event_id");

-- CreateIndex
CREATE UNIQUE INDEX "affiliate_payouts_transfer_reference_key" ON "affiliate_payouts"("transfer_reference");

-- CreateIndex
CREATE INDEX "affiliate_payouts_affiliate_id_status_idx" ON "affiliate_payouts"("affiliate_id", "status");

-- AddForeignKey
ALTER TABLE "affiliate_links" ADD CONSTRAINT "affiliate_links_affiliate_id_fkey" FOREIGN KEY ("affiliate_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affiliate_links" ADD CONSTRAINT "affiliate_links_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affiliate_payouts" ADD CONSTRAINT "affiliate_payouts_affiliate_id_fkey" FOREIGN KEY ("affiliate_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
