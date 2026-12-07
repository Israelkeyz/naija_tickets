// controllers/webhookController.js
// Paystack webhook handler: signature verification, idempotency, fee deduction
// from organizer's cut, and ticket issuance.
import crypto from "node:crypto";
import prisma from "../config/db.js";
import { envConfig } from "../config/env.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { issueTicketsForOrder } from "./orderController.js";
import { recordAffiliateEarningForPaidOrder } from "../utils/affiliateEarnings.js";

function verifyPaystackSignature(rawBodyBuffer, signatureHeader) {
  if (!signatureHeader || !envConfig.paystackWebhookSecret) return false;
  const expected = crypto
    .createHmac("sha512", envConfig.paystackWebhookSecret)
    .update(rawBodyBuffer)
    .digest("hex");

  const sigBuf = Buffer.from(signatureHeader, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;

  return crypto.timingSafeEqual(sigBuf, expBuf);
}

// POST /api/v1/webhooks/paystack
export const handlePaystackWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers["x-paystack-signature"];

  if (!verifyPaystackSignature(req.rawBody, signature))
    return res.fail(
      "Invalid Paystack webhook signature",
      401,
      "INVALID_WEBHOOK_SIGNATURE",
    );

  const eventPayload = req.body;

  // Acknowledge charge.success events
  if (eventPayload?.event !== "charge.success")
    return res.ok(
      { ignoredEvent: eventPayload?.event || "unknown" },
      "Webhook ignored",
    );

  const txData = eventPayload.data || {};
  const reference = txData.reference;
  const paidAmountKobo = BigInt(txData.amount || 0);
  const gatewayFeesKobo = BigInt(txData.fees || 0);
  const channel = txData.channel || "unknown";

  if (!reference)
    return res.fail(
      "Missing payment reference in webhook payload",
      400,
      "MISSING_REFERENCE",
    );

  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { paymentReference: reference },
    });

    // [update - phase 4]
    // Inside controllers/webhookController.js after prisma.$transaction(...) succeeds:
    // - for sending tickets to email after payment completes
    const paidOrderWithDetails = await prisma.order.findUnique({
      where: { paymentReference: reference },
      include: { event: true, tickets: true },
    });

    if (paidOrderWithDetails && paidOrderWithDetails.status === "PAID") {
      sendOrderTicketsEmail({
        order: paidOrderWithDetails,
        event: paidOrderWithDetails.event,
        tickets: paidOrderWithDetails.tickets,
      }).catch(() => {});
    }

    // Idempotency guard: if order is already PAID or REFUNDED, do nothing
    if (!order || order.status !== "PENDING") return;

    // Ensure paid amount matches expected order total
    if (paidAmountKobo < order.totalPaidKobo) return;

    // Deduct gateway collection fee from organizer's cut (platform keeps its configured % intact)
    const organizerNetAfterFees =
      order.ticketSubtotalKobo -
      order.platformFeeKobo -
      order.affiliateFeeKobo -
      gatewayFeesKobo;

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: "PAID",
        paymentChannel: channel,
        gatewayFeeKobo: gatewayFeesKobo,
        organizerNetKobo:
          organizerNetAfterFees > 0n ? organizerNetAfterFees : 0n,
        paidAt: new Date(),
      },
    });

    const itemsSnapshot = Array.isArray(order.itemsSnapshot)
      ? order.itemsSnapshot
      : [];

    // Move reserved stock to sold stock
    for (const item of itemsSnapshot) {
      await tx.ticketTier.update({
        where: { id: item.ticketTierId },
        data: {
          reservedQuantity: { decrement: item.quantity },
          soldQuantity: { increment: item.quantity },
        },
      });
    }

    // Issue QR / alphanumeric code tickets
    await issueTicketsForOrder(tx, order, itemsSnapshot);
    await recordAffiliateEarningForPaidOrder(tx, updatedOrder);

    // Record pending affiliate earning if referred via affiliate link
    if (order.affiliateCode && order.affiliateFeeKobo > 0n) {
      const affiliateUser = await tx.user.findFirst({
        where: {
          OR: [
            { id: order.affiliateCode },
            { email: { equals: order.affiliateCode, mode: "insensitive" } },
          ],
        },
      });

      if (affiliateUser) {
        await tx.affiliateEarning.create({
          data: {
            affiliateId: affiliateUser.id,
            eventId: order.eventId,
            orderId: order.id,
            referralCode: order.affiliateCode,
            commissionPct: order.event?.affiliateCommissionPct || 0,
            amountKobo: order.affiliateFeeKobo,
            status: "PENDING_EVENT",
          },
        });
      }
    }
  });

  return res.ok({ reference }, "Webhook processed");
});
