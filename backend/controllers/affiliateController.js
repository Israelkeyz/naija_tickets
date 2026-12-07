// controllers/affiliateController.js
// Affiliate link generation, click tracking, earnings dashboard, and commission withdrawals.
import crypto from "node:crypto";
import { z } from "zod";
import prisma from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { computePayoutDeductions } from "../utils/payoutMath.js";

const createLinkSchema = z.object({
  eventId: z.string().trim().min(1, "eventId is required"),
  customPrefix: z.string().trim().min(2).max(15).optional(),
});

const affiliatePayoutSchema = z.object({
  bankName: z.string().trim().min(2, "Bank name is required"),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "10-digit NUBAN account number is required"),
  accountName: z.string().trim().min(2, "Account name is required"),
  amountNaira: z.number().positive().optional(),
});

function buildReferralCode(fullName, customPrefix) {
  const baseSource = customPrefix || fullName.split(" ")[0] || "PROMO";
  const cleanPrefix = baseSource
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10);
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${cleanPrefix || "PROMO"}-${suffix}`;
}

// GET /api/v1/affiliates/events
// Lists published events with affiliate programs enabled
export const listAffiliateEnabledEvents = asyncHandler(async (req, res) => {
  const events = await prisma.event.findMany({
    where: {
      status: "PUBLISHED",
      affiliateEnabled: true,
      endTime: { gt: new Date() },
    },
    orderBy: { startTime: "asc" },
    select: {
      id: true,
      title: true,
      slug: true,
      category: true,
      bannerUrl: true,
      state: true,
      city: true,
      startTime: true,
      affiliateCommissionPct: true,
      ticketTiers: {
        where: { isActive: true },
        orderBy: { priceKobo: "asc" },
        select: { id: true, name: true, priceKobo: true },
      },
    },
  });

  return res.ok({ events }, "Affiliate-enabled events loaded");
});

// POST /api/v1/affiliates/links
// Generates a unique shareable referral link for the logged-in user on a specific event
export const generateAffiliateLink = asyncHandler(async (req, res) => {
  const { eventId, customPrefix } = createLinkSchema.parse(req.body);

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      affiliateEnabled: true,
      affiliateCommissionPct: true,
    },
  });

  if (!event || event.status !== "PUBLISHED")
    throw new AppError(
      "Event not found or not published",
      404,
      "EVENT_NOT_FOUND",
    );

  if (!event.affiliateEnabled || event.affiliateCommissionPct <= 0)
    throw new AppError(
      "Affiliate marketing is not enabled for this event",
      400,
      "AFFILIATE_DISABLED",
    );

  // Return existing link if user already generated one for this event
  const existingLink = await prisma.affiliateLink.findUnique({
    where: {
      affiliateId_eventId: {
        affiliateId: req.user.id,
        eventId: event.id,
      },
    },
  });

  if (existingLink)
    return res.ok(
      {
        link: existingLink,
        shareUrl: `${process.env.CLIENT_URL || "http://localhost:5173"}/events/${event.slug}?ref=${existingLink.referralCode}`,
        commissionPct: event.affiliateCommissionPct,
      },
      "Existing affiliate link retrieved",
    );

  const createdLink = await prisma.$transaction(async (tx) => {
    if (!req.user.roles.includes("AFFILIATE")) {
      await tx.user.update({
        where: { id: req.user.id },
        data: { roles: { push: "AFFILIATE" } },
      });
    }

    const referralCode = buildReferralCode(req.user.fullName, customPrefix);

    return tx.affiliateLink.create({
      data: {
        affiliateId: req.user.id,
        eventId: event.id,
        referralCode,
      },
    });
  });

  return res.created(
    {
      link: createdLink,
      shareUrl: `${process.env.CLIENT_URL || "http://localhost:5173"}/events/${event.slug}?ref=${createdLink.referralCode}`,
      commissionPct: event.affiliateCommissionPct,
    },
    "Affiliate referral link generated",
  );
});

// POST /api/v1/affiliates/links/:referralCode/click
// Public endpoint called by frontend when a user visits ?ref=CODE
export const trackAffiliateClick = asyncHandler(async (req, res) => {
  const referralCode = String(req.params.referralCode || "")
    .trim()
    .toUpperCase();

  const updated = await prisma.affiliateLink.updateMany({
    where: { referralCode },
    data: { clicksCount: { increment: 1 } },
  });

  return res.ok({ tracked: updated.count > 0 }, "Click tracked");
});

// GET /api/v1/affiliates/dashboard
export const getAffiliateDashboard = asyncHandler(async (req, res) => {
  const settings = (await prisma.platformSettings.findUnique({
    where: { id: 1 },
  })) || {
    minAffiliatePayoutKobo: 200000n,
    escrowHoldHours: 24,
  };

  const holdMs = Number(settings.escrowHoldHours ?? 24) * 60 * 60 * 1000;
  const cutoffDate = new Date(Date.now() - holdMs);

  // Promote PENDING_EVENT earnings to AVAILABLE once event ended + escrowHoldHours
  await prisma.affiliateEarning.updateMany({
    where: {
      affiliateId: req.user.id,
      status: "PENDING_EVENT",
      event: {
        status: { not: "CANCELLED" },
        endTime: { lte: cutoffDate },
      },
    },
    data: { status: "AVAILABLE" },
  });

  const [links, earnings, payouts] = await Promise.all([
    prisma.affiliateLink.findMany({
      where: { affiliateId: req.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        event: {
          select: {
            id: true,
            title: true,
            slug: true,
            startTime: true,
            endTime: true,
            status: true,
            affiliateCommissionPct: true,
          },
        },
      },
    }),
    prisma.affiliateEarning.findMany({
      where: { affiliateId: req.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        event: { select: { title: true, slug: true } },
        order: { select: { orderRef: true, totalPaidKobo: true } },
      },
    }),
    prisma.affiliatePayout.findMany({
      where: { affiliateId: req.user.id },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  let pendingKobo = 0n;
  let availableEarnedKobo = 0n;

  for (const e of earnings) {
    if (e.status === "PENDING_EVENT") pendingKobo += BigInt(e.amountKobo);
    if (e.status === "AVAILABLE") availableEarnedKobo += BigInt(e.amountKobo);
  }

  let alreadyRequestedKobo = 0n;
  for (const p of payouts) {
    if (["PENDING", "PROCESSING", "PAID"].includes(p.status)) {
      alreadyRequestedKobo += BigInt(p.requestedAmountKobo);
    }
  }

  const withdrawableKobo =
    availableEarnedKobo > alreadyRequestedKobo
      ? availableEarnedKobo - alreadyRequestedKobo
      : 0n;

  const baseUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const formattedLinks = links.map((l) => ({
    ...l,
    shareUrl: `${baseUrl}/events/${l.event.slug}?ref=${l.referralCode}`,
  }));

  return res.ok(
    {
      minAffiliatePayoutKobo: BigInt(
        settings.minAffiliatePayoutKobo,
      ).toString(),
      balances: {
        pendingEventKobo: pendingKobo.toString(),
        withdrawableKobo: withdrawableKobo.toString(),
        totalWithdrawnOrPendingPayoutKobo: alreadyRequestedKobo.toString(),
      },
      links: formattedLinks,
      earnings,
      payouts,
    },
    "Affiliate dashboard loaded",
  );
});

// POST /api/v1/affiliates/payouts/request
export const requestAffiliatePayout = asyncHandler(async (req, res) => {
  const parsed = affiliatePayoutSchema.parse(req.body);

  const settings = (await prisma.platformSettings.findUnique({
    where: { id: 1 },
  })) || {
    minAffiliatePayoutKobo: 200000n,
  };
  const minPayoutKobo = BigInt(settings.minAffiliatePayoutKobo);

  const payout = await prisma.$transaction(async (tx) => {
    const [availableEarnings, priorPayouts] = await Promise.all([
      tx.affiliateEarning.findMany({
        where: { affiliateId: req.user.id, status: "AVAILABLE" },
        select: { amountKobo: true },
      }),
      tx.affiliatePayout.findMany({
        where: {
          affiliateId: req.user.id,
          status: { in: ["PENDING", "PROCESSING", "PAID"] },
        },
        select: { requestedAmountKobo: true },
      }),
    ]);

    const totalAvailable = availableEarnings.reduce(
      (s, e) => s + BigInt(e.amountKobo),
      0n,
    );
    const totalUsed = priorPayouts.reduce(
      (s, p) => s + BigInt(p.requestedAmountKobo),
      0n,
    );
    const withdrawable =
      totalAvailable > totalUsed ? totalAvailable - totalUsed : 0n;

    const requestedKobo =
      parsed.amountNaira !== undefined
        ? BigInt(Math.round(Number(parsed.amountNaira) * 100))
        : withdrawable;

    if (requestedKobo < minPayoutKobo)
      throw new AppError(
        `Minimum affiliate withdrawal is ₦${(Number(minPayoutKobo) / 100).toLocaleString()}`,
        400,
        "BELOW_MINIMUM_PAYOUT",
      );

    if (requestedKobo > withdrawable)
      throw new AppError(
        "Insufficient withdrawable affiliate balance",
        400,
        "INSUFFICIENT_BALANCE",
      );

    const { transferFeeKobo, stampDutyKobo, netDisbursedKobo } =
      computePayoutDeductions(requestedKobo);

    return tx.affiliatePayout.create({
      data: {
        affiliateId: req.user.id,
        requestedAmountKobo: requestedKobo,
        transferFeeKobo,
        stampDutyKobo,
        netDisbursedKobo,
        bankName: parsed.bankName,
        accountNumber: parsed.accountNumber,
        accountName: parsed.accountName,
        transferReference: `AF-NG-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
        status: "PENDING",
      },
    });
  });

  return res.created({ payout }, "Affiliate payout request submitted");
});
