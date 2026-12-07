-- CreateTable
CREATE TABLE "gate_checkin_logs" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "ticket_id" TEXT,
    "ticket_code" TEXT NOT NULL,
    "usher_name" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "admitted_qty" INTEGER NOT NULL DEFAULT 0,
    "outcome" TEXT NOT NULL,
    "scanned_at" TIMESTAMP(3) NOT NULL,
    "synced_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gate_checkin_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "gate_checkin_logs_event_id_scanned_at_idx" ON "gate_checkin_logs"("event_id", "scanned_at");

-- CreateIndex
CREATE INDEX "gate_checkin_logs_ticket_id_idx" ON "gate_checkin_logs"("ticket_id");

-- AddForeignKey
ALTER TABLE "gate_checkin_logs" ADD CONSTRAINT "gate_checkin_logs_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
