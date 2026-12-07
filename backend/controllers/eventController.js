// controllers/eventController.js
// Event creation, Cloudinary banner upload, Nigerian ticket tier management,
// public event discovery, and Usher Gate PIN generation.
import crypto from "node:crypto";
import { z } from "zod";
import prisma from "../config/db.js";
import {
  deleteCloudinaryImage,
  uploadEventBanner,
} from "../config/cloudinary.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { computeCancelledOrderRefund } from "../utils/payoutMath.js";
import { sendEventCancelledRefundEmail } from "../utils/brevoEmail.js";

// Schema for an individual ticket tier on an event
const ticketTierInputSchema = z.object({
  name: z.string().trim().min(1, "Tier name is required").max(100),
  tierCategory: z
    .enum([
      "SINGLE",
      "GROUP_TABLE",
      "VIP_TABLE",
      "COUPLES",
      "BACKSTAGE",
      "FREE",
    ])
    .optional()
    .default("SINGLE"),
  description: z.string().trim().max(300).nullable().optional(),
  // Accepts price in Naira (e.g. 10000 for ₦10,000, or 0 for free) and converts safely to Kobo
  priceNaira: z.number().min(0, "Ticket price cannot be negative"),
  // Number of guests admitted by 1 unit of this tier (e.g. 1 for Single, 5 for Table of 5)
  admitsCount: z.number().int().min(1).max(100).optional().default(1),
  totalQuantity: z
    .number()
    .int()
    .min(1, "Total quantity must be at least 1")
    .max(100000),
  maxPerOrder: z.number().int().min(1).max(50).optional().default(10),
  salesStart: z.string().datetime().nullable().optional(),
  salesEnd: z.string().datetime().nullable().optional(),
});

const createEventSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Event title must be at least 3 characters")
    .max(160),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(5000),
  category: z.string().trim().min(2).max(50).default("CONCERT"),
  // Base64 data URI or image URL uploaded to Cloudinary
  bannerImage: z.string().trim().nullable().optional(),
  state: z.string().trim().min(2, "Nigerian state is required").max(60),
  city: z.string().trim().min(2, "City/area is required").max(80),
  venueName: z.string().trim().min(2, "Venue name is required").max(150),
  venueAddress: z.string().trim().min(4, "Venue address is required").max(250),
  googleMapsUrl: z.string().trim().url().nullable().optional(),
  startTime: z.string().datetime("startTime must be a valid ISO datetime"),
  endTime: z.string().datetime("endTime must be a valid ISO datetime"),
  feeBearer: z.enum(["BUYER", "ORGANIZER"]).optional().default("BUYER"),
  affiliateEnabled: z.boolean().optional().default(false),
  affiliateCommissionPct: z.number().min(0).max(50).optional().default(0),
  status: z.enum(["DRAFT", "PUBLISHED"]).optional().default("PUBLISHED"),
  // Array of ticket tiers (Early Bird, Single, VIP, VVIP, Table for 5, etc.)
  ticketTiers: z
    .array(ticketTierInputSchema)
    .min(1, "At least one ticket tier is required"),
});

const addTierSchema = ticketTierInputSchema;

function makeEventSlug(title) {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base || "naija-event"}-${suffix}`;
}

// Convert Naira (supports decimals like 2500.50) to Kobo BigInt cleanly
function nairaToKobo(nairaAmount) {
  return BigInt(Math.round(Number(nairaAmount) * 100));
}

// GET /api/v1/events/tier-presets
// Returns common Nigerian show/event ticket tier templates for the frontend builder UI
export const getNigerianTierPresets = asyncHandler(async (req, res) => {
  const presets = [
    {
      name: "Early Bird",
      tierCategory: "SINGLE",
      admitsCount: 1,
      description: "Discounted early access pass for 1 guest",
    },
    {
      name: "Regular / Single",
      tierCategory: "SINGLE",
      admitsCount: 1,
      description: "Standard admission pass for 1 guest",
    },
    {
      name: "Couples Pass",
      tierCategory: "COUPLES",
      admitsCount: 2,
      description: "Entry pass for 2 guests",
    },
    {
      name: "VIP Single",
      tierCategory: "VIP_TABLE",
      admitsCount: 1,
      description: "VIP zone access for 1 guest",
    },
    {
      name: "VVIP Single",
      tierCategory: "VIP_TABLE",
      admitsCount: 1,
      description: "Front-row / VVIP lounge access for 1 guest",
    },
    {
      name: "Silver Table for 4",
      tierCategory: "GROUP_TABLE",
      admitsCount: 4,
      description: "Reserved table admitting up to 4 guests",
    },
    {
      name: "Gold Table for 5",
      tierCategory: "GROUP_TABLE",
      admitsCount: 5,
      description: "Reserved table admitting up to 5 guests",
    },
    {
      name: "Platinum Table for 6",
      tierCategory: "VIP_TABLE",
      admitsCount: 6,
      description: "Premium table admitting up to 6 guests",
    },
    {
      name: "Royal Table for 10",
      tierCategory: "VIP_TABLE",
      admitsCount: 10,
      description: "Full table admitting up to 10 guests",
    },
    {
      name: "Cabana / Booth (10 Guests)",
      tierCategory: "VIP_TABLE",
      admitsCount: 10,
      description: "Private cabana/booth for up to 10 guests",
    },
    {
      name: "Backstage / Artist Pass",
      tierCategory: "BACKSTAGE",
      admitsCount: 1,
      description: "Backstage & artist area access",
    },
    {
      name: "Student / Campus Pass",
      tierCategory: "SINGLE",
      admitsCount: 1,
      description: "Special discounted pass for students",
    },
    {
      name: "Free RSVP Pass",
      tierCategory: "FREE",
      admitsCount: 1,
      description: "Complimentary registration pass",
    },
  ];

  return res.ok({ presets }, "Nigerian ticket tier presets loaded");
});

// GET /api/v1/events?state=&city=&category=&search=
// Public discovery endpoint for browsing published Nigerian events
export const listPublicEvents = asyncHandler(async (req, res) => {
  const state = String(req.query.state || "").trim();
  const city = String(req.query.city || "").trim();
  const category = String(req.query.category || "")
    .trim()
    .toUpperCase();
  const search = String(req.query.search || "").trim();

  const where = {
    status: "PUBLISHED",
  };

  if (state) {
    where.state = { equals: state, mode: "insensitive" };
  }
  if (city) {
    where.city = { contains: city, mode: "insensitive" };
  }
  if (category && category !== "ALL") {
    where.category = { equals: category, mode: "insensitive" };
  }
  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { venueName: { contains: search, mode: "insensitive" } },
      { city: { contains: search, mode: "insensitive" } },
    ];
  }

  const events = await prisma.event.findMany({
    where,
    orderBy: { startTime: "asc" },
    include: {
      organizer: {
        select: {
          id: true,
          brandName: true,
          slug: true,
          logoUrl: true,
          isVerified: true,
        },
      },
      ticketTiers: {
        where: { isActive: true },
        orderBy: { priceKobo: "asc" },
        select: {
          id: true,
          name: true,
          tierCategory: true,
          description: true,
          priceKobo: true,
          admitsCount: true,
          totalQuantity: true,
          soldQuantity: true,
          reservedQuantity: true,
          maxPerOrder: true,
        },
      },
    },
  });

  // Attach computed availableTickets per tier
  const enriched = events.map((ev) => ({
    ...ev,
    ticketTiers: ev.ticketTiers.map((t) => ({
      ...t,
      availableQuantity: Math.max(
        0,
        t.totalQuantity - t.soldQuantity - t.reservedQuantity,
      ),
    })),
  }));

  return res.ok({ events: enriched, count: enriched.length }, "Events loaded");
});

// GET /api/v1/events/:slug
// Public single event page payload including all ticket tiers
export const getEventBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params;

  const event = await prisma.event.findUnique({
    where: { slug },
    include: {
      organizer: {
        select: {
          id: true,
          brandName: true,
          slug: true,
          bio: true,
          logoUrl: true,
          instagramHandle: true,
          xHandle: true,
          isVerified: true,
        },
      },
      ticketTiers: {
        where: { isActive: true },
        orderBy: { priceKobo: "asc" },
      },
    },
  });

  if (!event || event.status === "DRAFT") {
    throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");
  }

  const tiersWithAvailability = event.ticketTiers.map((t) => ({
    ...t,
    availableQuantity: Math.max(
      0,
      t.totalQuantity - t.soldQuantity - t.reservedQuantity,
    ),
  }));

  return res.ok(
    {
      event: {
        ...event,
        ticketTiers: tiersWithAvailability,
      },
    },
    "Event details loaded",
  );
});

// POST /api/v1/events
// Creates a new event + multiple ticket tiers (and optional Cloudinary banner upload).
export const createEvent = asyncHandler(async (req, res) => {
  const parsed = createEventSchema.parse(req.body);

  const start = new Date(parsed.startTime);
  const end = new Date(parsed.endTime);

  if (end <= start)
    throw new AppError(
      "Event endTime must be after startTime",
      400,
      "INVALID_EVENT_DATES",
    );

  if (parsed.affiliateEnabled && parsed.affiliateCommissionPct <= 0) {
    throw new AppError(
      "Set affiliateCommissionPct greater than 0 when affiliateEnabled is true",
      400,
      "INVALID_AFFILIATE_COMMISSION",
    );
  }

  // Ensure user has an OrganizerProfile (create a starter one if they haven't yet)
  let organizerProfile = await prisma.organizerProfile.findUnique({
    where: { userId: req.user.id },
  });

  if (!organizerProfile) {
    organizerProfile = await prisma.$transaction(async (tx) => {
      if (!req.user.roles.includes("ORGANIZER"))
        await tx.user.update({
          where: { id: req.user.id },
          data: { roles: { push: "ORGANIZER" } },
        });

      return tx.organizerProfile.create({
        data: {
          userId: req.user.id,
          brandName: req.user.fullName,
          slug: makeEventSlug(req.user.fullName),
        },
      });
    });
  }

  // Upload flyer image to Cloudinary if provided
  let uploadedBanner = { bannerUrl: null, bannerPublicId: null };
  if (parsed.bannerImage)
    uploadedBanner = await uploadEventBanner(parsed.bannerImage);

  try {
    const createdEvent = await prisma.event.create({
      data: {
        organizerId: organizerProfile.id,
        title: parsed.title,
        slug: makeEventSlug(parsed.title),
        description: parsed.description,
        category: parsed.category.toUpperCase(),
        bannerUrl: uploadedBanner.bannerUrl,
        bannerPublicId: uploadedBanner.bannerPublicId,
        state: parsed.state,
        city: parsed.city,
        venueName: parsed.venueName,
        venueAddress: parsed.venueAddress,
        googleMapsUrl: parsed.googleMapsUrl || null,
        startTime: start,
        endTime: end,
        feeBearer: parsed.feeBearer,
        affiliateEnabled: parsed.affiliateEnabled,
        affiliateCommissionPct: parsed.affiliateEnabled
          ? parsed.affiliateCommissionPct
          : 0,
        status: parsed.status,
        ticketTiers: {
          create: parsed.ticketTiers.map((tier) => ({
            name: tier.name,
            tierCategory: tier.tierCategory,
            description: tier.description || null,
            priceKobo: nairaToKobo(tier.priceNaira),
            admitsCount: tier.admitsCount,
            totalQuantity: tier.totalQuantity,
            maxPerOrder: tier.maxPerOrder,
            salesStart: tier.salesStart ? new Date(tier.salesStart) : null,
            salesEnd: tier.salesEnd ? new Date(tier.salesEnd) : null,
          })),
        },
      },
      include: {
        ticketTiers: true,
      },
    });

    return res.created(
      { event: createdEvent },
      "Event and ticket tiers created successfully",
    );
  } catch (err) {
    // Clean up uploaded Cloudinary asset if DB creation fails
    if (uploadedBanner.bannerPublicId) {
      await deleteCloudinaryImage(uploadedBanner.bannerPublicId);
    }
    throw err;
  }
});

// POST /api/v1/events/:eventId/tiers
// Allows an organizer to add another ticket tier (e.g. "Phase 2 VIP" or "Table for 10") to an existing event
export const addTicketTier = asyncHandler(async (req, res) => {
  const { eventId } = req.params;
  const parsed = addTierSchema.parse(req.body);

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { organizer: true },
  });

  if (!event) throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");

  if (
    event.organizer.userId !== req.user.id &&
    !req.user.roles.includes("SUPER_ADMIN")
  ) {
    throw new AppError("You do not own this event", 403, "FORBIDDEN");
  }

  const tier = await prisma.ticketTier.create({
    data: {
      eventId: event.id,
      name: parsed.name,
      tierCategory: parsed.tierCategory,
      description: parsed.description || null,
      priceKobo: nairaToKobo(parsed.priceNaira),
      admitsCount: parsed.admitsCount,
      totalQuantity: parsed.totalQuantity,
      maxPerOrder: parsed.maxPerOrder,
      salesStart: parsed.salesStart ? new Date(parsed.salesStart) : null,
      salesEnd: parsed.salesEnd ? new Date(parsed.salesEnd) : null,
    },
  });

  return res.created({ tier }, "Ticket tier added to event");
});

// POST /api/v1/events/:eventId/gate-pin
// Generates a 6-digit Gate PIN for Usher Gate Mode (valid until 12 hours after event ends)
export const generateGatePin = asyncHandler(async (req, res) => {
  const { eventId } = req.params;

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { organizer: true },
  });

  if (!event) throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");

  if (
    event.organizer.userId !== req.user.id &&
    !req.user.roles.includes("SUPER_ADMIN")
  )
    throw new AppError("You do not own this event", 403, "FORBIDDEN");

  const pin = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(
    new Date(event.endTime).getTime() + 12 * 60 * 60 * 1000,
  );

  const updated = await prisma.event.update({
    where: { id: event.id },
    data: {
      gatePin: pin,
      gatePinExpiresAt: expiresAt,
    },
    select: {
      id: true,
      title: true,
      slug: true,
      gatePin: true,
      gatePinExpiresAt: true,
    },
  });

  return res.ok({ gateAccess: updated }, "Usher Gate PIN generated");
});

// [UPDATE] - PHASE 4 BACKEND
// Append to controllers/eventController.js:

const cancelEventSchema = z.object({
  reason: z.string().trim().max(400).optional(),
});

// POST /api/v1/events/:eventId/cancel
// Cancels an event, freezes payouts, and processes refunds for paid orders.
export const cancelEventAndRefund = asyncHandler(async (req, res) => {
  const { eventId } = req.params;
  const { reason } = cancelEventSchema.parse(req.body || {});

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { organizer: true },
  });

  if (!event) throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");

  const isOwner = event.organizer.userId === req.user.id;
  const isAdmin = req.user.roles.includes("SUPER_ADMIN");
  if (!isOwner && !isAdmin)
    throw new AppError("Not authorized to cancel this event", 403, "FORBIDDEN");

  if (event.status === "CANCELLED")
    throw new AppError(
      "This event is already cancelled",
      400,
      "ALREADY_CANCELLED",
    );

  // Mark event as CANCELLED and void any pending affiliate commissions
  await prisma.$transaction(async (tx) => {
    await tx.event.update({
      where: { id: event.id },
      data: { status: "CANCELLED" },
    });

    await tx.affiliateEarning.updateMany({
      where: { eventId: event.id, status: "PENDING_EVENT" },
      data: { status: "VOIDED" },
    });
  });

  // Fetch all PAID orders for this event to process refunds
  const paidOrders = await prisma.order.findMany({
    where: { eventId: event.id, status: "PAID" },
  });

  const refundResults = [];

  for (const order of paidOrders) {
    const { originalPaidKobo, feeDeductedKobo, refundedAmountKobo } =
      computeCancelledOrderRefund(order);

    let gatewayRef = null;
    let refundStatus = "RECORDED_OFFLINE";
    let notes = reason || "Event cancelled";

    if (
      envConfig.paystackSecretKey &&
      order.paymentReference &&
      refundedAmountKobo > 0n
    ) {
      try {
        const psRes = await fetch("https://api.paystack.co/refund", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${envConfig.paystackSecretKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            transaction: order.paymentReference,
            amount: Number(refundedAmountKobo),
            customer_note: notes,
          }),
        });
        const psJson = await psRes.json();
        if (psRes.ok && psJson.status) {
          refundStatus = "PROCESSED";
          gatewayRef =
            psJson.data?.transaction?.reference || order.paymentReference;
        } else {
          refundStatus = "FAILED";
          notes = psJson.message || "Paystack refund API failed";
        }
      } catch (err) {
        refundStatus = "FAILED";
        notes = err.message;
      }
    }

    await prisma.$transaction(async (tx) => {
      if (refundStatus === "PROCESSED" || refundStatus === "RECORDED_OFFLINE") {
        await tx.order.update({
          where: { id: order.id },
          data: { status: "REFUNDED" },
        });

        await tx.ticket.updateMany({
          where: { orderId: order.id },
          data: { status: "REFUNDED" },
        });
      }

      await tx.refundLog.create({
        data: {
          eventId: event.id,
          orderId: order.id,
          orderRef: order.orderRef,
          buyerEmail: order.buyerEmail,
          originalPaidKobo,
          feeDeductedKobo,
          refundedAmountKobo,
          gatewayReference: gatewayRef,
          status: refundStatus,
          notes,
        },
      });
    });

    // [update - phase 4]
    sendEventCancelledRefundEmail({
      toEmail: order.buyerEmail,
      buyerName: order.buyerName,
      eventTitle: event.title,
      orderRef: order.orderRef,
      refundedAmountKobo,
      feeDeductedKobo,
      reason: notes,
    }).catch(async (err) => {
      console.error(
        `[CANCEL REFUND EMAIL FAILED] orderRef=${order.orderRef} to=${order.buyerEmail}:`,
        err.message,
      );

      // Optional: append a note onto the RefundLog so admins can see email delivery failed
      try {
        await prisma.refundLog.updateMany({
          where: { orderId: order.id, eventId: event.id },
          data: {
            notes: `${notes || "Event cancelled"} | Refund email failed: ${err.message}`,
          },
        });
      } catch (logErr) {
        console.error("[REFUND LOG UPDATE FAILED]", logErr.message);
      }
    });

    refundResults.push({
      orderRef: order.orderRef,
      buyerEmail: order.buyerEmail,
      originalPaidKobo: originalPaidKobo.toString(),
      feeDeductedKobo: feeDeductedKobo.toString(),
      refundedAmountKobo: refundedAmountKobo.toString(),
      status: refundStatus,
    });
  }

  return res.ok(
    {
      eventId: event.id,
      status: "CANCELLED",
      refundedOrdersCount: refundResults.length,
      refunds: refundResults,
    },
    "Event cancelled and refund processing completed",
  );
});
