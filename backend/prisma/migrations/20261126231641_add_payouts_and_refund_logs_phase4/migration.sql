-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('PENDING', 'PROCESSING', 'PAID', 'FAILED', 'REJECTED');

-- CreateTable
CREATE TABLE "payouts" (
    "id" TEXT NOT NULL,
    "organizer_id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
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
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refund_logs" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "order_ref" TEXT NOT NULL,
    "buyer_email" TEXT NOT NULL,
    "original_paid_kobo" BIGINT NOT NULL,
    "fee_deducted_kobo" BIGINT NOT NULL DEFAULT 0,
    "refunded_amount_kobo" BIGINT NOT NULL,
    "gateway_reference" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PROCESSED',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refund_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payouts_transfer_reference_key" ON "payouts"("transfer_reference");

-- CreateIndex
CREATE INDEX "payouts_organizer_id_status_idx" ON "payouts"("organizer_id", "status");

-- CreateIndex
CREATE INDEX "payouts_event_id_idx" ON "payouts"("event_id");

-- CreateIndex
CREATE INDEX "refund_logs_event_id_idx" ON "refund_logs"("event_id");

-- CreateIndex
CREATE INDEX "refund_logs_order_id_idx" ON "refund_logs"("order_id");

-- AddForeignKey
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "organizer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund_logs" ADD CONSTRAINT "refund_logs_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
