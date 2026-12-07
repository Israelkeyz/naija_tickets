// controllers/organizerController.js
// Organizer profile creation/editing, Nigerian bank resolution via Paystack, and KYC submission.
import { z } from "zod";
import prisma from "../config/db.js";
import { envConfig } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { computePayoutDeductions } from "../utils/payoutMath.js";
import { uploadBufferToCloudinary } from "../utils/cloudinaryUpload.js";

const resolveBankSchema = z.object({
  bankCode: z.string().trim().min(3, "Bank code is required"),
  accountNumber: z
    .string()
    .trim()
    .regex(
      /^\d{10}$/,
      "Nigerian NUBAN account number must be exactly 10 digits",
    ),
});

const upsertOrganizerSchema = z.object({
  brandName: z
    .string()
    .trim()
    .min(2, "Brand or organization name is required")
    .max(120),
  bio: z.string().trim().max(1000).nullable().optional(),
  logoUrl: z.string().trim().url().nullable().optional(),
  instagramHandle: z.string().trim().max(60).nullable().optional(),
  xHandle: z.string().trim().max(60).nullable().optional(),

  // KYC & bank details
  businessType: z.enum(["INDIVIDUAL", "REGISTERED_BUSINESS"]).optional(),
  cacNumber: z.string().trim().max(40).nullable().optional(),
  idType: z
    .enum(["NIN", "DRIVERS_LICENSE", "PASSPORT", "VOTERS_CARD"])
    .nullable()
    .optional(),
  idNumber: z.string().trim().max(50).nullable().optional(),
  kycDocumentUrl: z.string().trim().url().nullable().optional(),

  bankName: z.string().trim().min(2).max(100).nullable().optional(),
  bankCode: z.string().trim().min(3).max(20).nullable().optional(),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Account number must be 10 digits")
    .nullable()
    .optional(),
  accountName: z.string().trim().min(2).max(150).nullable().optional(),

  // Set to true when organizer wants to submit KYC for Super Admin review
  submitForVerification: z.boolean().optional().default(false),
});

function createSlug(text) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") +
    "-" +
    Math.random().toString(36).slice(2, 6)
  );
}

function maskIdNumber(idNum) {
  if (!idNum) return null;
  if (idNum.length <= 4) return "****";
  return `${"*".repeat(idNum.length - 4)}${idNum.slice(-4)}`;
}

// [UPDATE]
// Helper: Creates a Paystack Transfer Recipient (RCP_...) for a Nigerian bank account
async function createPaystackTransferRecipient({
  accountName,
  accountNumber,
  bankCode,
}) {
  if (!envConfig.paystackSecretKey) {
    return `RCP_DEV_${accountNumber}_${Date.now()}`;
  }

  const response = await fetch("https://api.paystack.co/transferrecipient", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${envConfig.paystackSecretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: "nuban",
      name: accountName,
      account_number: accountNumber,
      bank_code: bankCode,
      currency: "NGN",
    }),
  });

  const payload = await response.json();

  // [update - phase 4]
  if (!response.ok || !payload.status || !payload.data?.recipient_code) {
    // In Paystack test mode (sk_test_...), non-sandbox test account numbers fail NUBAN resolution.
    // Fall back to a test recipient code so local/staging testing isn't blocked.
    if (envConfig.paystackSecretKey.startsWith("sk_test_")) {
      return `RCP_TEST_${accountNumber}_${Date.now()}`;
    }

    throw new AppError(
      payload.message || "Failed to create Paystack transfer recipient",
      502,
      "PAYSTACK_RECIPIENT_FAILED",
    );
  }

  return payload.data.recipient_code;
}

// POST /api/v1/organizers/resolve-bank
// Resolves a 10-digit Nigerian bank account via Paystack API (with mock fallback in dev if no key set).
export const resolveBankAccount = asyncHandler(async (req, res) => {
  const { bankCode, accountNumber } = resolveBankSchema.parse(req.body);

  if (!envConfig.paystackSecretKey) {
    // Helpful fallback during local development before adding PAYSTACK_SECRET_KEY
    return res.ok(
      {
        accountNumber,
        bankCode,
        accountName:
          "TEST ACCOUNT HOLDER (SET PAYSTACK_SECRET_KEY FOR LIVE LOOKUP)",
        isMock: true,
      },
      "Bank account resolved (dev mode)",
    );
  }

  const response = await fetch(
    `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(
      accountNumber,
    )}&bank_code=${encodeURIComponent(bankCode)}`,
    {
      headers: {
        Authorization: `Bearer ${envConfig.paystackSecretKey}`,
        "Content-Type": "application/json",
      },
    },
  );

  const payload = await response.json();
  if (!response.ok || !payload.status) {
    throw new AppError(
      payload.message || "Could not verify bank account details with Paystack",
      400,
      "BANK_RESOLUTION_FAILED",
    );
  }

  return res.ok(
    {
      accountNumber: payload.data.account_number,
      bankCode,
      accountName: payload.data.account_name,
      isMock: false,
    },
    "Bank account resolved successfully",
  );
});

// GET /api/v1/organizers/me
export const getMyOrganizerProfile = asyncHandler(async (req, res) => {
  const profile = await prisma.organizerProfile.findUnique({
    where: { userId: req.user.id },
  });

  if (!profile) {
    return res.ok({ profile: null }, "No organizer profile created yet");
  }

  return res.ok({ profile }, "Organizer profile retrieved");
});

// [UPDATE]
// PUT /api/v1/organizers/profile
// Creates or updates organizer profile & KYC info. Grants ORGANIZER role automatically,
// while keeping `isVerified: false` until Super Admin manually approves.
export const upsertOrganizerProfile = asyncHandler(async (req, res) => {
  const parsed = upsertOrganizerSchema.parse(req.body);

  const existingProfile = await prisma.organizerProfile.findUnique({
    where: { userId: req.user.id },
  });

  const maskedId = parsed.idNumber
    ? maskIdNumber(parsed.idNumber)
    : existingProfile?.idNumberMasked;

  // Determine final bank values (incoming value or existing DB value)
  const finalBankName =
    parsed.bankName !== undefined ? parsed.bankName : existingProfile?.bankName;
  const finalBankCode =
    parsed.bankCode !== undefined ? parsed.bankCode : existingProfile?.bankCode;
  const finalAccountNumber =
    parsed.accountNumber !== undefined
      ? parsed.accountNumber
      : existingProfile?.accountNumber;
  const finalAccountName =
    parsed.accountName !== undefined
      ? parsed.accountName
      : existingProfile?.accountName;

  // Automatically create/refresh Paystack recipientCode whenever bank details are complete
  // and either recipientCode is missing or bankCode/accountNumber changed.
  const bankChanged =
    existingProfile &&
    ((parsed.bankCode && parsed.bankCode !== existingProfile.bankCode) ||
      (parsed.accountNumber &&
        parsed.accountNumber !== existingProfile.accountNumber));

  let recipientCode = existingProfile?.recipientCode || null;

  if (finalBankCode && finalAccountNumber && finalAccountName) {
    if (!recipientCode || bankChanged) {
      recipientCode = await createPaystackTransferRecipient({
        accountName: finalAccountName,
        accountNumber: finalAccountNumber,
        bankCode: finalBankCode,
      });
    }
  }

  let nextKycStatus = existingProfile?.kycStatus || "UNSUBMITTED";
  const nextIsVerified = existingProfile?.isVerified || false;

  // [update - phase 5]
  let uploadedDocUrl = null;
  if (req.file) {
    uploadedDocUrl = await uploadBufferToCloudinary(
      req.file,
      "naija_tickets/organizer_docs",
    );
    parsed.kycDocumentUrl = uploadedDocUrl;
  }

  if (parsed.submitForVerification) {
    const finalIdType = parsed.idType ?? existingProfile?.idType;

    if (
      !finalAccountNumber ||
      !finalAccountName ||
      !finalBankCode ||
      !finalIdType
    ) {
      throw new AppError(
        "Complete your bank account details and ID type before submitting for verification",
        400,
        "INCOMPLETE_KYC",
      );
    }

    nextKycStatus = "PENDING_REVIEW";
  }

  const result = await prisma.$transaction(async (tx) => {
    const currentUser = await tx.user.findUnique({
      where: { id: req.user.id },
    });

    // [update - phase 4 revisions]
    if (!currentUser)
      throw new AppError("User not found", 404, "USER_NOT_FOUND");

    if (!currentUser.roles.includes("ORGANIZER")) {
      await tx.user.update({
        where: { id: req.user.id },
        data: { roles: { push: "ORGANIZER" } },
      });
    }

    if (existingProfile) {
      return tx.organizerProfile.update({
        where: { userId: req.user.id },
        data: {
          brandName: parsed.brandName,
          bio: parsed.bio !== undefined ? parsed.bio : existingProfile.bio,
          logoUrl:
            parsed.logoUrl !== undefined
              ? parsed.logoUrl
              : existingProfile.logoUrl,
          instagramHandle:
            parsed.instagramHandle !== undefined
              ? parsed.instagramHandle
              : existingProfile.instagramHandle,
          xHandle:
            parsed.xHandle !== undefined
              ? parsed.xHandle
              : existingProfile.xHandle,
          businessType: parsed.businessType ?? existingProfile.businessType,
          cacNumber:
            parsed.cacNumber !== undefined
              ? parsed.cacNumber
              : existingProfile.cacNumber,
          idType:
            parsed.idType !== undefined
              ? parsed.idType
              : existingProfile.idType,
          idNumberMasked: maskedId,
          kycDocumentUrl:
            parsed.kycDocumentUrl !== undefined
              ? parsed.kycDocumentUrl
              : existingProfile.kycDocumentUrl,
          bankName: finalBankName,
          bankCode: finalBankCode,
          accountNumber: finalAccountNumber,
          accountName: finalAccountName,
          recipientCode,
          kycStatus: nextKycStatus,
          isVerified: nextIsVerified,
          rejectionReason:
            nextKycStatus === "PENDING_REVIEW"
              ? null
              : existingProfile.rejectionReason,
        },
      });
    }

    return tx.organizerProfile.create({
      data: {
        userId: req.user.id,
        brandName: parsed.brandName,
        slug: createSlug(parsed.brandName),
        bio: parsed.bio || null,
        logoUrl: parsed.logoUrl || null,
        instagramHandle: parsed.instagramHandle || null,
        xHandle: parsed.xHandle || null,
        businessType: parsed.businessType || "INDIVIDUAL",
        cacNumber: parsed.cacNumber || null,
        idType: parsed.idType || null,
        idNumberMasked: maskedId || null,
        kycDocumentUrl: parsed.kycDocumentUrl || null,
        bankName: finalBankName || null,
        bankCode: finalBankCode || null,
        accountNumber: finalAccountNumber || null,
        accountName: finalAccountName || null,
        recipientCode,
        kycStatus: nextKycStatus,
        isVerified: false,
      },
    });
  });

  return res.ok(
    {
      profile: result,
      payoutPolicyNote: result.isVerified
        ? "Your account is verified by Super Admin: you can request payouts anytime."
        : "Unverified organizers can request payouts 24 hours after an event ends. Submit KYC for Super Admin review.",
    },
    "Organizer profile saved",
  );
});

// POST /api/v1/organizers/sync-recipient
// Generates and saves recipientCode for an organizer who already saved bank details
export const syncTransferRecipient = asyncHandler(async (req, res) => {
  const profile = await prisma.organizerProfile.findUnique({
    where: { userId: req.user.id },
  });

  if (!profile)
    throw new AppError(
      "Organizer profile not found",
      404,
      "ORGANIZER_PROFILE_MISSING",
    );

  if (!profile.bankCode || !profile.accountNumber || !profile.accountName)
    throw new AppError(
      "Bank code, account number, and account name must be saved first",
      400,
      "BANK_DETAILS_INCOMPLETE",
    );

  const recipientCode = await createPaystackTransferRecipient({
    accountName: profile.accountName,
    accountNumber: profile.accountNumber,
    bankCode: profile.bankCode,
  });

  const updatedProfile = await prisma.organizerProfile.update({
    where: { id: profile.id },
    data: { recipientCode },
  });

  return res.ok(
    { profile: updatedProfile },
    "Paystack transfer recipient generated and saved",
  );
});

// [UPDATE] - PHASE 4 BACKEND

// Append these imports and handlers to controllers/organizerController.js:

const requestPayoutSchema = z.object({
  eventId: z.string().trim().min(1, "eventId is required"),
  // Optional: omit to withdraw full available balance for that event, or pass amount in Naira
  amountNaira: z
    .number()
    .positive("Payout amount must be greater than 0")
    .optional(),
});

// Helper that computes financial balances for a single event belonging to an organizer
async function computeEventPayoutBreakdown(event, profile, settings) {
  const paidOrders = await prisma.order.findMany({
    where: {
      eventId: event.id,
      status: "PAID",
    },
    select: {
      organizerNetKobo: true,
    },
  });

  const totalEarnedNetKobo = paidOrders.reduce(
    (sum, o) => sum + BigInt(o.organizerNetKobo || 0n),
    0n,
  );

  // Sum all payouts that have been requested, processing, or already paid
  const existingPayouts = await prisma.payout.findMany({
    where: {
      eventId: event.id,
      organizerId: profile.id,
      status: { in: ["PENDING", "PROCESSING", "PAID"] },
    },
    select: {
      requestedAmountKobo: true,
    },
  });

  const alreadyRequestedOrPaidKobo = existingPayouts.reduce(
    (sum, p) => sum + BigInt(p.requestedAmountKobo || 0n),
    0n,
  );

  const holdHours = Number(settings?.escrowHoldHours ?? 24);
  const escrowUnlockTime = new Date(
    new Date(event.endTime).getTime() + holdHours * 60 * 60 * 1000,
  );
  const now = new Date();
  const hasEscrowWindowPassed = now >= escrowUnlockTime;
  const hasEventEnded = now >= new Date(event.endTime);

  let maxWithdrawableCumulativeKobo = 0n;
  let eligibilityReason = "";

  if (event.status === "CANCELLED") {
    maxWithdrawableCumulativeKobo = 0n;
    eligibilityReason = "Payouts are frozen because this event is cancelled.";
  } else if (profile.isVerified) {
    // Verified organizers can withdraw anytime, with a pre-event reserve cap (default 70%)
    if (hasEventEnded) {
      maxWithdrawableCumulativeKobo = totalEarnedNetKobo;
      eligibilityReason = "Verified organizer: full earned balance available.";
    } else {
      const capPct = BigInt(Number(settings?.verifiedPreEventCapPct ?? 70));
      maxWithdrawableCumulativeKobo = (totalEarnedNetKobo * capPct) / 100n;
      eligibilityReason = `Verified organizer: up to ${capPct}% available pre-event (100% after event ends).`;
    }
  } else {
    // Unverified organizers can only request payout 24h after event end
    if (hasEscrowWindowPassed) {
      maxWithdrawableCumulativeKobo = totalEarnedNetKobo;
      eligibilityReason = `Unverified organizer: ${holdHours}h post-event escrow hold has elapsed.`;
    } else {
      maxWithdrawableCumulativeKobo = 0n;
      eligibilityReason = `Unverified organizer: payout unlocks at ${escrowUnlockTime.toISOString()} (${holdHours}h after event end).`;
    }
  }

  const availableForPayoutKobo =
    maxWithdrawableCumulativeKobo > alreadyRequestedOrPaidKobo
      ? maxWithdrawableCumulativeKobo - alreadyRequestedOrPaidKobo
      : 0n;

  const lockedBalanceKobo =
    totalEarnedNetKobo > alreadyRequestedOrPaidKobo + availableForPayoutKobo
      ? totalEarnedNetKobo - alreadyRequestedOrPaidKobo - availableForPayoutKobo
      : 0n;

  return {
    eventId: event.id,
    eventTitle: event.title,
    eventStatus: event.status,
    endTime: event.endTime,
    escrowUnlockTime,
    totalEarnedNetKobo,
    alreadyRequestedOrPaidKobo,
    availableForPayoutKobo,
    lockedBalanceKobo,
    canRequestNow: availableForPayoutKobo > 0n && event.status !== "CANCELLED",
    eligibilityReason,
  };
}

// GET /api/v1/organizers/balances
// Shows organizer verification status, minimum payout threshold, and per-event balances.
export const getOrganizerBalances = asyncHandler(async (req, res) => {
  const profile = await prisma.organizerProfile.findUnique({
    where: { userId: req.user.id },
  });

  if (!profile) {
    throw new AppError(
      "Create an organizer profile first",
      404,
      "ORGANIZER_PROFILE_MISSING",
    );
  }

  const settings = (await prisma.platformSettings.findUnique({
    where: { id: 1 },
  })) || {
    minOrganizerPayoutKobo: 5_000_00n,
    escrowHoldHours: 24,
    verifiedPreEventCapPct: 70,
  };

  const events = await prisma.event.findMany({
    where: { organizerId: profile.id },
    orderBy: { startTime: "desc" },
  });

  const breakdowns = [];
  let totalAvailableKobo = 0n;
  let totalLockedKobo = 0n;
  let totalEarnedKobo = 0n;

  for (const ev of events) {
    const b = await computeEventPayoutBreakdown(ev, profile, settings);
    totalAvailableKobo += b.availableForPayoutKobo;
    totalLockedKobo += b.lockedBalanceKobo;
    totalEarnedKobo += b.totalEarnedNetKobo;
    breakdowns.push(b);
  }

  const payoutsHistory = await prisma.payout.findMany({
    where: { organizerId: profile.id },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return res.ok(
    {
      isVerified: profile.isVerified,
      kycStatus: profile.kycStatus,
      bankConfigured: Boolean(
        profile.accountNumber && profile.bankCode && profile.accountName,
      ),
      minOrganizerPayoutKobo: BigInt(
        settings.minOrganizerPayoutKobo,
      ).toString(),
      summary: {
        totalEarnedNetKobo: totalEarnedKobo.toString(),
        availableForPayoutKobo: totalAvailableKobo.toString(),
        lockedBalanceKobo: totalLockedKobo.toString(),
      },
      events: breakdowns,
      payouts: payoutsHistory,
    },
    "Organizer balances loaded",
  );
});

// POST /api/v1/organizers/payouts/request
// Requests a payout for an eligible event, enforces minimum payout & verification rules,
// deducts transfer fee + stamp duty (>= ₦10,000), and initiates Paystack transfer if configured.
export const requestOrganizerPayout = asyncHandler(async (req, res) => {
  const { eventId, amountNaira } = requestPayoutSchema.parse(req.body);

  const profile = await prisma.organizerProfile.findUnique({
    where: { userId: req.user.id },
  });

  if (!profile)
    throw new AppError(
      "Organizer profile not found",
      404,
      "ORGANIZER_PROFILE_MISSING",
    );

  if (!profile.accountNumber || !profile.bankCode || !profile.accountName)
    throw new AppError(
      "Configure and verify your Nigerian bank account in your organizer profile before requesting a payout",
      400,
      "BANK_ACCOUNT_MISSING",
    );

  const event = await prisma.event.findFirst({
    where: { id: eventId, organizerId: profile.id },
  });

  if (!event)
    throw new AppError(
      "Event not found for this organizer",
      404,
      "EVENT_NOT_FOUND",
    );

  const settings = (await prisma.platformSettings.findUnique({
    where: { id: 1 },
  })) || {
    minOrganizerPayoutKobo: 500000n,
    escrowHoldHours: 24,
    verifiedPreEventCapPct: 70,
  };

  const minPayoutKobo = BigInt(settings.minOrganizerPayoutKobo);

  const payoutRecord = await prisma.$transaction(async (tx) => {
    // Lock the event row to serialize concurrent payout requests for the same event
    await tx.$queryRaw`SELECT id FROM events WHERE id = ${event.id} FOR UPDATE`;

    const breakdown = await computeEventPayoutBreakdown(
      event,
      profile,
      settings,
    );

    if (!breakdown.canRequestNow || breakdown.availableForPayoutKobo <= 0n) {
      throw new AppError(
        breakdown.eligibilityReason,
        403,
        "PAYOUT_NOT_ELIGIBLE",
      );
    }

    const requestedKobo =
      amountNaira !== undefined
        ? BigInt(Math.round(Number(amountNaira) * 100))
        : breakdown.availableForPayoutKobo;

    if (requestedKobo < minPayoutKobo)
      throw new AppError(
        `Requested payout (₦${(Number(requestedKobo) / 100).toLocaleString()}) is below the minimum payout of ₦${(
          Number(minPayoutKobo) / 100
        ).toLocaleString()}`,
        400,
        "BELOW_MINIMUM_PAYOUT",
      );

    if (requestedKobo > breakdown.availableForPayoutKobo)
      throw new AppError(
        `Requested amount exceeds available withdrawable balance for this event`,
        400,
        "INSUFFICIENT_AVAILABLE_BALANCE",
      );

    const { transferFeeKobo, stampDutyKobo, netDisbursedKobo } =
      computePayoutDeductions(requestedKobo);

    if (netDisbursedKobo <= 0n)
      throw new AppError(
        "Payout amount is too small after transfer fees",
        400,
        "AMOUNT_TOO_SMALL",
      );

    const transferRef = `PO-NG-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    return tx.payout.create({
      data: {
        organizerId: profile.id,
        eventId: event.id,
        requestedAmountKobo: requestedKobo,
        transferFeeKobo,
        stampDutyKobo,
        netDisbursedKobo,
        bankName: profile.bankName || "Nigerian Bank",
        accountNumber: profile.accountNumber,
        accountName: profile.accountName,
        transferReference: transferRef,
        status: "PENDING",
      },
    });
  });

  // If PAYSTACK_SECRET_KEY is configured and recipient exists, initiate Paystack transfer
  let finalPayout = payoutRecord;
  if (envConfig.paystackSecretKey && profile.recipientCode) {
    try {
      const psRes = await fetch("https://api.paystack.co/transfer", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${envConfig.paystackSecretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          source: "balance",
          amount: Number(payoutRecord.netDisbursedKobo),
          recipient: profile.recipientCode,
          reference: payoutRecord.transferReference,
          reason: `Event payout: ${event.title}`,
        }),
      });
      const psJson = await psRes.json();

      if (psRes.ok && psJson.status) {
        finalPayout = await prisma.payout.update({
          where: { id: payoutRecord.id },
          data: {
            status: "PROCESSING",
            processedAt: new Date(),
          },
        });
      } else {
        finalPayout = await prisma.payout.update({
          where: { id: payoutRecord.id },
          data: {
            status: "FAILED",
            failureReason:
              psJson.message || "Paystack transfer initiation failed",
          },
        });
      }
    } catch (err) {
      finalPayout = await prisma.payout.update({
        where: { id: payoutRecord.id },
        data: {
          status: "FAILED",
          failureReason: err.message,
        },
      });
    }
  }

  return res.created({ payout: finalPayout }, "Payout request recorded");
});

// UPDATE - Phase 4
// GET /api/v1/organizers/events
export const getMyOrganizerEvents = asyncHandler(async (req, res) => {
  const profile = await prisma.organizerProfile.findUnique({
    where: { userId: req.user.id },
  });

  if (!profile) return res.ok({ events: [] }, "No organizer profile yet");

  const events = await prisma.event.findMany({
    where: { organizerId: profile.id },
    orderBy: { createdAt: "desc" },
    include: {
      ticketTiers: true,
      _count: {
        select: {
          orders: true,
          tickets: true,
        },
      },
    },
  });

  return res.ok({ events }, "Organizer events loaded");
});
