// controllers/orderController.js
// Checkout flow supporting guest (non-registered) buyers, multiple ticket tiers per order,
// atomic PostgreSQL row-level stock reservation, and Paystack initialization.
import { z } from "zod";
import prisma from "../config/db.js";
import { envConfig } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { normalizeNigerianPhone } from "../utils/phone.js";
import {
  buildSignedQrPayload,
  generateHumanTicketCode,
  generateOrderRef,
} from "../utils/ticketCode.js";
import { sendOrderTicketsEmail } from "../utils/brevoEmail.js";
import { recordAffiliateEarningForPaidOrder } from "../utils/affiliateEarnings.js";

const checkoutItemSchema = z.object({
  ticketTierId: z.string().trim().min(1, "ticketTierId is required"),
  quantity: z.number().int().min(1, "Quantity must be at least 1").max(20),
});

const checkoutSchema = z.object({
  eventId: z.string().trim().min(1, "eventId is required"),
  // Buyer info works for both guests (req.user === null) and signed-in users
  buyerName: z.string().trim().min(2, "Buyer full name is required").max(120),
  buyerEmail: z
    .string()
    .trim()
    .email("Valid buyer email is required for ticket delivery"),
  buyerPhone: z.string().trim().min(7, "Buyer phone number is required"),
  // Array of ticket tiers being purchased (e.g. Single + VIP + Table for 5)
  items: z.array(checkoutItemSchema).min(1, "Select at least one ticket tier"),
  // Optional affiliate referral code captured from ?ref=
  affiliateCode: z.string().trim().max(60).nullable().optional(),
});

// Helper to issue Ticket rows when an order is 100% free (₦0) or paid via webhook
export async function issueTicketsForOrder(tx, order, itemsSnapshot) {
  const ticketsToCreate = [];

  for (const item of itemsSnapshot) {
    for (let q = 0; q < item.quantity; q++) {
      const ticketCode = generateHumanTicketCode();
      const qrPayload = buildSignedQrPayload({
        ticketCode,
        eventId: order.eventId,
        admitsCount: item.admitsCount,
      });

      ticketsToCreate.push({
        orderId: order.id,
        eventId: order.eventId,
        ticketTierId: item.ticketTierId,
        ticketCode,
        qrPayload,
        holderName: order.buyerName,
        admitsCount: item.admitsCount,
        checkedInCount: 0,
        status: "VALID",
      });
    }
  }

  await tx.ticket.createMany({
    data: ticketsToCreate,
  });

  return ticketsToCreate;
}

// POST /api/v1/orders/checkout
// Works with or without a Bearer token (non-registered users can buy tickets).
export const createCheckoutOrder = asyncHandler(async (req, res) => {
  const parsed = checkoutSchema.parse(req.body);

  const normalizedPhone = normalizeNigerianPhone(parsed.buyerPhone);
  if (!normalizedPhone)
    throw new AppError(
      "Please provide a valid Nigerian phone number (e.g. 08012345678)",
      400,
      "INVALID_PHONE",
    );

  const normalizedEmail = parsed.buyerEmail.toLowerCase();

  // Fetch singleton PlatformSettings (defaults to 5% if not yet seeded)
  const settings = (await prisma.platformSettings.findUnique({
    where: { id: 1 },
  })) || {
    platformFeePercent: 5.0,
  };

  const event = await prisma.event.findUnique({
    where: { id: parsed.eventId },
    include: {
      organizer: { select: { userId: true } },
    },
  });

  if (!event || event.status !== "PUBLISHED")
    throw new AppError(
      "This event is not available for ticket sales",
      400,
      "EVENT_UNAVAILABLE",
    );

  if (new Date(event.endTime) < new Date())
    throw new AppError("This event has already ended", 400, "EVENT_ENDED");

  // Merge duplicate ticketTierId entries if client sent the same tier twice
  const mergedMap = new Map();
  for (const item of parsed.items) {
    mergedMap.set(
      item.ticketTierId,
      (mergedMap.get(item.ticketTierId) || 0) + item.quantity,
    );
  }

  const orderRef = generateOrderRef();
  const expiresAt = new Date(Date.now() + 12 * 60 * 1000); // 12-minute reservation window

  // Atomic transaction with row-level locking on TicketTier rows
  const createdOrder = await prisma.$transaction(async (tx) => {
    let subtotalKobo = 0n;
    const itemsSnapshot = [];

    for (const [tierId, qty] of mergedMap.entries()) {
      // Lock the specific TicketTier row in PostgreSQL so concurrent buyers cannot oversell
      const lockedRows = await tx.$queryRaw`
        SELECT id, event_id, name, price_kobo, admits_count, total_quantity,
               sold_quantity, reserved_quantity, max_per_order, is_active
        FROM ticket_tiers
        WHERE id = ${tierId} AND event_id = ${event.id}
        FOR UPDATE
      `;

      const tier = lockedRows[0];
      if (!tier || !tier.is_active)
        throw new AppError(
          `Ticket tier ${tierId} is not active for this event`,
          400,
          "TIER_UNAVAILABLE",
        );

      if (qty > tier.max_per_order)
        throw new AppError(
          `Maximum ${tier.maxPerOrder} allowed per order for "${tier.name}"`,
          400,
          "MAX_PER_ORDER_EXCEEDED",
        );

      const available =
        Number(tier.total_quantity) -
        Number(tier.sold_quantity) -
        Number(tier.reserved_quantity);

      if (available < qty)
        throw new AppError(
          `Only ${Math.max(0, available)} left for "${tier.name}"`,
          409,
          "INSUFFICIENT_TICKETS",
        );

      const unitPriceKobo = BigInt(tier.price_kobo);
      subtotalKobo += unitPriceKobo * BigInt(qty);

      itemsSnapshot.push({
        ticketTierId: tier.id,
        tierName: tier.name,
        quantity: qty,
        admitsCount: Number(tier.admits_count),
        unitPriceKobo: unitPriceKobo.toString(),
      });

      // Reserve stock temporarily while payment is in flight
      await tx.ticketTier.update({
        where: { id: tier.id },
        data: {
          reservedQuantity: { increment: qty },
        },
      });
    }

    // Calculate configurable platform cut (default 5%)
    const platformFeeKobo =
      (subtotalKobo * BigInt(Math.round(settings.platformFeePercent * 100))) /
      10000n;

    // [update - phase 4]
    let affiliateFeeKobo = 0n;
    let validAffiliateCode = null;
    let affiliateUserId = null;

    if (
      event.affiliateEnabled &&
      event.affiliateCommissionPct > 0 &&
      parsed.affiliateCode
    ) {
      const normalizedCode = parsed.affiliateCode.trim().toUpperCase();
      const affLink = await tx.affiliateLink.findUnique({
        where: { referralCode: normalizedCode },
      });

      // Credit affiliate only if link belongs to this event and buyer is not self-referring
      if (
        affLink &&
        affLink.eventId === event.id &&
        affLink.affiliateId !== req.user?.id
      ) {
        validAffiliateCode = affLink.referralCode;
        affiliateUserId = affLink.affiliateId;
        affiliateFeeKobo =
          (subtotalKobo *
            BigInt(Math.round(event.affiliateCommissionPct * 100))) /
          10000n;
      }
    }
    // Calculate affiliate commission if event has affiliates enabled & code provided
    // let affiliateFeeKobo = 0n;
    // let validAffiliateCode = null;
    // if (
    //   event.affiliateEnabled &&
    //   event.affiliateCommissionPct > 0 &&
    //   parsed.affiliateCode
    // ) {
    //   validAffiliateCode = parsed.affiliateCode.trim();
    //   affiliateFeeKobo =
    //     (subtotalKobo *
    //       BigInt(Math.round(event.affiliateCommissionPct * 100))) /
    //     10000n;
    // }

    // If order is ₦0 (free RSVP), complete immediately without Paystack

    const isFreeOrder = subtotalKobo === 0n;

    const order = await tx.order.create({
      data: {
        orderRef,
        userId: req.user ? req.user.id : null, // Null for non-registered guest checkout
        eventId: event.id,
        buyerName: parsed.buyerName,
        buyerEmail: normalizedEmail,
        buyerPhone: normalizedPhone,
        itemsSnapshot,
        ticketSubtotalKobo: subtotalKobo,
        platformFeePct: settings.platformFeePercent,
        platformFeeKobo,
        gatewayFeeKobo: 0n,
        affiliateFeeKobo,
        affiliateUserId,
        organizerNetKobo: isFreeOrder
          ? 0n
          : subtotalKobo - platformFeeKobo - affiliateFeeKobo,
        totalPaidKobo: subtotalKobo,
        affiliateCode: validAffiliateCode,
        paymentReference: orderRef,
        status: isFreeOrder ? "PAID" : "PENDING",
        expiresAt,
        paidAt: isFreeOrder ? new Date() : null,
      },
    });

    if (isFreeOrder) {
      // Convert reserved stock into sold stock and issue passes immediately
      for (const item of itemsSnapshot) {
        await tx.ticketTier.update({
          where: { id: item.ticketTierId },
          data: {
            reservedQuantity: { decrement: item.quantity },
            soldQuantity: { increment: item.quantity },
          },
        });
      }
      await issueTicketsForOrder(tx, order, itemsSnapshot);

      // [update - phase 7]
      await recordAffiliateEarningForPaidOrder(tx, updatedOrder);
    }

    return order;
  });

  // After tx completes for a free order (isFreeOrder === true):
  if (createdOrder.status === "PAID") {
    const issuedTickets = await prisma.ticket.findMany({
      where: { orderId: createdOrder.id },
    });
    sendOrderTicketsEmail({
      order: createdOrder,
      event,
      tickets: issuedTickets,
    }).catch(() => {});
  }

  // If paid order, initialize Paystack transaction so frontend gets authorization_url / access_code
  let paystackInitialization = null;
  if (createdOrder.status === "PENDING") {
    if (!envConfig.paystackSecretKey) {
      // Useful response in dev before adding PAYSTACK_SECRET_KEY so you can test order creation
      paystackInitialization = {
        mockMode: true,
        reference: createdOrder.orderRef,
        amountKobo: createdOrder.totalPaidKobo.toString(),
        note: "Set PAYSTACK_SECRET_KEY in .env to get live Paystack authorization_url",
      };
    } else {
      const psRes = await fetch(
        "https://api.paystack.co/transaction/initialize",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${envConfig.paystackSecretKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: createdOrder.buyerEmail,
            amount: Number(createdOrder.totalPaidKobo), // Paystack expects amount in Kobo
            reference: createdOrder.orderRef,
            callback_url: `${envConfig.clientUrl}/orders/${createdOrder.orderRef}/verify`,
            metadata: {
              orderId: createdOrder.id,
              eventId: event.id,
              buyerName: createdOrder.buyerName,
              buyerPhone: createdOrder.buyerPhone,
              isGuest: !req.user,
            },
          }),
        },
      );

      const psData = await psRes.json();
      if (!psRes.ok || !psData.status)
        throw new AppError(
          psData.message || "Failed to initialize Paystack payment",
          502,
          "PAYSTACK_INIT_FAILED",
        );

      paystackInitialization = psData.data;
    }
  }

  return res.created(
    {
      order: createdOrder,
      isGuestCheckout: !req.user,
      paystack: paystackInitialization,
    },
    createdOrder.status === "PAID"
      ? "Free tickets issued successfully"
      : "Order created and ticket stock reserved. Complete payment to receive tickets.",
  );
});

// GET /api/v1/orders/:orderRef/tickets?email=
// Lets guests or logged-in buyers retrieve their tickets by orderRef + email
export const getOrderTickets = asyncHandler(async (req, res) => {
  const { orderRef } = req.params;
  const emailParam = String(req.query.email || "")
    .toLowerCase()
    .trim();

  const order = await prisma.order.findUnique({
    where: { orderRef },
    include: {
      event: {
        select: {
          title: true,
          slug: true,
          venueName: true,
          venueAddress: true,
          city: true,
          state: true,
          startTime: true,
        },
      },
      tickets: {
        include: {
          ticketTier: {
            select: { name: true, tierCategory: true },
          },
        },
      },
    },
  });

  if (!order) {
    throw new AppError("Order not found", 404, "ORDER_NOT_FOUND");
  }

  const isOwnerByAuth = req.user && order.userId === req.user.id;
  const isOwnerByGuestEmail =
    emailParam && order.buyerEmail.toLowerCase() === emailParam;

  if (!isOwnerByAuth && !isOwnerByGuestEmail) {
    throw new AppError(
      "Provide the matching buyer email query (?email=...) or sign in to view these tickets",
      403,
      "ORDER_ACCESS_DENIED",
    );
  }

  return res.ok(
    {
      order: {
        id: order.id,
        orderRef: order.orderRef,
        status: order.status,
        buyerName: order.buyerName,
        buyerEmail: order.buyerEmail,
        totalPaidKobo: order.totalPaidKobo,
        paidAt: order.paidAt,
      },
      event: order.event,
      tickets: order.tickets,
    },
    "Order tickets retrieved",
  );
});

// [UPDATE]
// Add to controllers/orderController.js
// GET /api/v1/orders/:orderRef/verify
// Verifies payment directly with Paystack API and issues tickets if paid (idempotent).
export const verifyOrderPayment = asyncHandler(async (req, res) => {
  const { orderRef } = req.params;

  const existingOrder = await prisma.order.findUnique({
    where: { orderRef },
    include: { tickets: true },
  });

  if (!existingOrder) {
    throw new AppError("Order not found", 404, "ORDER_NOT_FOUND");
  }

  // Already paid -> return existing tickets immediately
  if (existingOrder.status === "PAID") {
    return res.ok(
      { order: existingOrder, tickets: existingOrder.tickets },
      "Order already paid",
    );
  }

  if (!envConfig.paystackSecretKey) {
    throw new AppError(
      "PAYSTACK_SECRET_KEY is not configured",
      500,
      "PAYSTACK_NOT_CONFIGURED",
    );
  }

  // Ask Paystack directly for the transaction status
  const psRes = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(orderRef)}`,
    {
      headers: {
        Authorization: `Bearer ${envConfig.paystackSecretKey}`,
      },
    },
  );

  const psData = await psRes.json();
  if (!psRes.ok || !psData.status || psData.data?.status !== "success")
    throw new AppError(
      `Payment is not completed yet (Paystack status: ${psData.data?.status || "unpaid"})`,
      400,
      "PAYMENT_NOT_VERIFIED",
    );

  const paidAmountKobo = BigInt(psData.data.amount || 0);
  const gatewayFeesKobo = BigInt(psData.data.fees || 0);
  const channel = psData.data.channel || "unknown";

  if (paidAmountKobo < existingOrder.totalPaidKobo)
    throw new AppError(
      "Paid amount is less than order total",
      400,
      "UNDERPAYMENT",
    );

  await prisma.$transaction(async (tx) => {
    const freshOrder = await tx.order.findUnique({
      where: { id: existingOrder.id },
    });
    if (!freshOrder || freshOrder.status !== "PENDING") return;

    const organizerNetAfterFees =
      freshOrder.ticketSubtotalKobo -
      freshOrder.platformFeeKobo -
      freshOrder.affiliateFeeKobo -
      gatewayFeesKobo;

    await tx.order.update({
      where: { id: freshOrder.id },
      data: {
        status: "PAID",
        paymentChannel: channel,
        gatewayFeeKobo: gatewayFeesKobo,
        organizerNetKobo:
          organizerNetAfterFees > 0n ? organizerNetAfterFees : 0n,
        paidAt: new Date(),
      },
    });

    const itemsSnapshot = Array.isArray(freshOrder.itemsSnapshot)
      ? freshOrder.itemsSnapshot
      : [];

    for (const item of itemsSnapshot) {
      await tx.ticketTier.update({
        where: { id: item.ticketTierId },
        data: {
          reservedQuantity: { decrement: item.quantity },
          soldQuantity: { increment: item.quantity },
        },
      });
    }

    await issueTicketsForOrder(tx, freshOrder, itemsSnapshot);
  });

  const completedOrder = await prisma.order.findUnique({
    where: { orderRef },
    include: { tickets: true },
  });

  // [UPDATE - phase 4]
  // And at the end of verifyOrderPayment (right after completedOrder is fetched): send email for the newly acquired ticket(s)
  const eventDetails = await prisma.event.findUnique({
    where: { id: completedOrder.eventId },
  });
  if (eventDetails && completedOrder.tickets?.length) {
    sendOrderTicketsEmail({
      order: completedOrder,
      event: eventDetails,
      tickets: completedOrder.tickets,
    }).catch(() => {});
  }

  return res.ok(
    { order: completedOrder, tickets: completedOrder.tickets },
    "Payment verified and tickets issued",
  );
});
