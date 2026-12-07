// controllers/adminController.js
// Super Admin endpoints: dashboard statistics, user filtering/inspection/disabling,
// manual organizer verification, and configurable platform fee & minimum payout settings.
import { z } from "zod";
import prisma from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendOrganizerVerifiedEmail } from "../utils/brevoEmail.js";

const toggleUserStatusSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().trim().max(300).optional(),
});

const verifyOrganizerSchema = z.object({
  isVerified: z.boolean(),
  rejectionReason: z.string().trim().max(300).optional(),
});

const updateSettingsSchema = z.object({
  platformFeePercent: z
    .number()
    .min(0, "Platform fee cannot be negative")
    .max(50, "Platform fee cannot exceed 50%")
    .optional(),
  // Minimum payouts passed in Naira (converted to Kobo) OR directly in Kobo string/number
  minOrganizerPayoutKobo: z.union([z.string(), z.number()]).optional(),
  minAffiliatePayoutKobo: z.union([z.string(), z.number()]).optional(),
  escrowHoldHours: z.number().int().min(0).max(720).optional(),
  verifiedPreEventCapPct: z.number().int().min(0).max(100).optional(),
});

function parseKoboInput(val, fieldName) {
  if (val === undefined) return undefined;
  const big = BigInt(String(val));
  if (big < 0n) {
    throw new AppError(
      `${fieldName} cannot be negative`,
      400,
      "INVALID_AMOUNT",
    );
  }
  return big;
}

// [update - phase 5]
function parsePercentage(value, fieldName, max = 100) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || num > max) {
    throw new AppError(
      `${fieldName} must be a number between 0 and ${max}`,
      400,
      "INVALID_SETTING",
    );
  }
  return num;
}
function parseNonNegativeInt(value, fieldName, max = 100000) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0 || num > max) {
    throw new AppError(
      `${fieldName} must be a whole number between 0 and ${max}`,
      400,
      "INVALID_SETTING",
    );
  }
  return num;
}

// GET /api/v1/admin/overview
// Returns dashboard KPIs & queue counts for the Super Admin dashboard.
// [UDPATE - PHASE 4]- Replace the financials block in getAdminOverview with live Prisma aggregates:
export const getAdminOverview = asyncHandler(async (req, res) => {
  const [
    totalUsers,
    activeUsers,
    disabledUsers,
    totalOrganizers,
    verifiedOrganizers,
    pendingKycCount,
    totalEvents,
    publishedEvents,
    cancelledEvents,
    paidOrders,
    completedPayouts,
    refundLogs,
    settings,
    recentAuditLogs,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isActive: true } }),
    prisma.user.count({ where: { isActive: false } }),
    prisma.organizerProfile.count(),
    prisma.organizerProfile.count({ where: { isVerified: true } }),
    prisma.organizerProfile.count({
      where: { kycStatus: "PENDING_REVIEW", isVerified: false },
    }),
    prisma.event.count(),
    prisma.event.count({ where: { status: "PUBLISHED" } }),
    prisma.event.count({ where: { status: "CANCELLED" } }),
    prisma.order.findMany({
      where: { status: { in: ["PAID", "REFUNDED"] } },
      select: {
        totalPaidKobo: true,
        platformFeeKobo: true,
        organizerNetKobo: true,
      },
    }),
    prisma.payout.findMany({
      where: { status: { in: ["PROCESSING", "PAID"] } },
      select: { netDisbursedKobo: true },
    }),
    prisma.refundLog.findMany({
      where: { status: { in: ["PROCESSED", "RECORDED_OFFLINE"] } },
      select: { refundedAmountKobo: true, feeDeductedKobo: true },
    }),
    prisma.platformSettings.findUnique({ where: { id: 1 } }),
    prisma.auditLog.findMany({
      take: 15,
      orderBy: { createdAt: "desc" },
      include: {
        actor: { select: { id: true, fullName: true, email: true } },
        targetUser: { select: { id: true, fullName: true, email: true } },
      },
    }),
  ]);

  // Calculate financials - phase 4

  let gmvKobo = 0n;
  let platformRevenueKobo = 0n;
  let totalOrganizerNetKobo = 0n;

  for (const o of paidOrders) {
    gmvKobo += BigInt(o.totalPaidKobo || 0n);
    platformRevenueKobo += BigInt(o.platformFeeKobo || 0n);
    totalOrganizerNetKobo += BigInt(o.organizerNetKobo || 0n);
  }

  let payoutsDisbursedKobo = 0n;
  for (const p of completedPayouts) {
    payoutsDisbursedKobo += BigInt(p.netDisbursedKobo || 0n);
  }

  let totalRefundedKobo = 0n;
  let refundFeesCoveredKobo = 0n;
  for (const r of refundLogs) {
    totalRefundedKobo += BigInt(r.refundedAmountKobo || 0n);
    refundFeesCoveredKobo += BigInt(r.feeDeductedKobo || 0n);
  }

  return res.ok(
    {
      users: {
        total: totalUsers,
        active: activeUsers,
        disabled: disabledUsers,
      },
      organizers: {
        total: totalOrganizers,
        verified: verifiedOrganizers,
        pendingKycReview: pendingKycCount,
      },
      events: {
        total: totalEvents,
        published: publishedEvents,
        cancelled: cancelledEvents,
      },
      financials: {
        grossMerchandiseValueKobo: gmvKobo.toString(),
        platformRevenueKobo: platformRevenueKobo.toString(),
        totalOrganizerNetKobo: totalOrganizerNetKobo.toString(),
        payoutsDisbursedKobo: payoutsDisbursedKobo.toString(),
        totalRefundedKobo: totalRefundedKobo.toString(),
        refundFeesCoveredKobo: refundFeesCoveredKobo.toString(),
      },
      settings,
      recentAuditLogs,
    },
    "Super Admin dashboard overview loaded",
  );
});

// [UPDATE] - PHASE 4 BACKEND
// PATCH /api/v1/admin/payouts/:payoutId/status
// Allows Super Admin to mark a payout request as PAID or FAILED
export const updatePayoutStatusByAdmin = asyncHandler(async (req, res) => {
  const { payoutId } = req.params;
  const schema = z.object({
    status: z.enum(["PAID", "FAILED"]),
    failureReason: z.string().trim().max(300).optional(),
  });
  const { status, failureReason } = schema.parse(req.body);

  const payout = await prisma.payout.findUnique({ where: { id: payoutId } });
  if (!payout)
    throw new AppError("Payout record not found", 404, "PAYOUT_NOT_FOUND");

  const updated = await prisma.payout.update({
    where: { id: payoutId },
    data: {
      status,
      processedAt: new Date(),
      failureReason:
        status === "FAILED"
          ? failureReason || "Marked failed by Super Admin"
          : null,
    },
  });

  return res.ok({ payout: updated }, `Payout status updated to ${status}`);
});

// GET /api/v1/admin/users?search=&role=&isActive=
// Powers the Users tab: filterable by name (or email/phone) and role.
// [update -phase 5]
// controllers/adminController.js
// Paginated user listing (max 10 per page) + detailed user stats for the admin modal.

const MAX_USERS_PER_PAGE = 10;
const VALID_ROLES = new Set([
  "ATTENDEE",
  "AFFILIATE",
  "ORGANIZER",
  "SUPER_ADMIN",
]);
export const listUsers = asyncHandler(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const role = String(req.query.role || "")
    .trim()
    .toUpperCase();
  const isActiveParam = req.query.isActive;

  const rawPage = Number.parseInt(String(req.query.page ?? "1"), 10);
  const rawLimit = Number.parseInt(
    String(req.query.limit ?? String(MAX_USERS_PER_PAGE)),
    10,
  );

  if (Number.isNaN(rawPage) || rawPage < 1) {
    throw new AppError(
      "Page must be a positive integer",
      400,
      "INVALID_PAGINATION",
    );
  }
  if (Number.isNaN(rawLimit) || rawLimit < 1) {
    throw new AppError(
      "Limit must be a positive integer",
      400,
      "INVALID_PAGINATION",
    );
  }

  const page = rawPage;
  const limit = Math.min(rawLimit, MAX_USERS_PER_PAGE);
  const skip = (page - 1) * limit;

  const where = {};

  if (search) {
    where.OR = [
      { fullName: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { phone: { contains: search, mode: "insensitive" } },
    ];
  }

  if (role && role !== "ALL") {
    if (!VALID_ROLES.has(role)) {
      throw new AppError("Invalid role filter", 400, "INVALID_ROLE_FILTER");
    }
    where.roles = { has: role };
  }

  if (isActiveParam !== undefined && isActiveParam !== "") {
    if (isActiveParam === "true") {
      where.isActive = true;
    } else if (isActiveParam === "false") {
      where.isActive = false;
    } else {
      throw new AppError(
        "isActive filter must be 'true' or 'false'",
        400,
        "INVALID_STATUS_FILTER",
      );
    }
  }

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        avatarUrl: true,
        roles: true,
        isActive: true,
        createdAt: true,
        organizerProfile: {
          select: {
            brandName: true,
            kycStatus: true,
            isVerified: true,
            bankName: true,
            accountNumber: true,
          },
        },
        _count: {
          select: {
            orders: true,
            affiliateLinks: true,
            affiliateEarnings: true,
            affiliatePayouts: true,
          },
        },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return res.ok(
    {
      users,
      count: users.length,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    },
    "Users list fetched",
  );
});

// GET /api/v1/admin/users/:id
// Returns complete user details for the "Click user to open modal" view in Super Admin.
// [update - phase 5]
export const getUserDetailsForModal = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!id || typeof id !== "string" || !id.trim()) {
    throw new AppError("Valid user ID is required", 400, "INVALID_USER_ID");
  }

  const user = await prisma.user.findUnique({
    where: { id: id.trim() },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      avatarUrl: true,
      roles: true,
      isActive: true,
      disabledAt: true,
      disabledReason: true,
      createdAt: true,
      updatedAt: true,
      organizerProfile: {
        include: {
          _count: {
            select: {
              events: true,
              payouts: true,
            },
          },
        },
      },
      _count: {
        select: {
          orders: true,
          affiliateLinks: true,
          affiliateEarnings: true,
          affiliatePayouts: true,
        },
      },
      targetedAuditLogs: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          actor: { select: { id: true, fullName: true, email: true } },
        },
      },
    },
  });

  if (!user) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }

  // Count tickets issued across orders belonging to this user and sum PAID order spend
  const [ticketsCount, paidSpendAgg] = await Promise.all([
    prisma.ticket.count({
      where: {
        order: { userId: user.id },
      },
    }),
    prisma.order.aggregate({
      where: {
        userId: user.id,
        status: "PAID",
      },
      _sum: {
        totalPaidKobo: true,
      },
    }),
  ]);

  const totalSpentKobo = (paidSpendAgg._sum?.totalPaidKobo ?? 0n).toString();

  return res.ok(
    {
      user: {
        ...user,
        stats: {
          ordersCount: user._count?.orders ?? 0,
          ticketsCount,
          eventsCount: user.organizerProfile?._count?.events ?? 0,
          affiliateLinksCount: user._count?.affiliateLinks ?? 0,
          totalSpentKobo,
        },
      },
    },
    "User details loaded for modal",
  );
});

// PATCH /api/v1/admin/users/:id/status
// Disables or re-enables a user account (e.g., for fraudulent behavior) and bumps tokenVersion.
export const toggleUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive, reason } = toggleUserStatusSchema.parse(req.body);

  // Prevent Super Admin from accidentally disabling their own account
  if (id === req.user.id && !isActive) {
    throw new AppError(
      "You cannot disable your own Super Admin account",
      400,
      "SELF_DISABLE_BLOCKED",
    );
  }

  const targetUser = await prisma.user.findUnique({ where: { id } });
  if (!targetUser) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }

  const updatedUser = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id },
      data: {
        isActive,
        disabledAt: isActive ? null : new Date(),
        disabledReason: isActive ? null : reason || "Disabled by Super Admin",
        // Revoke active sessions when disabling a user
        ...(!isActive ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        roles: true,
        isActive: true,
        disabledAt: true,
        disabledReason: true,
      },
    });

    await tx.auditLog.create({
      data: {
        action: isActive ? "USER_ENABLED" : "USER_DISABLED",
        actorId: req.user.id,
        targetUserId: id,
        details: { reason: reason || null },
      },
    });

    return updated;
  });

  return res.ok(
    { user: updatedUser },
    isActive
      ? "User account enabled"
      : "User account disabled and sessions revoked",
  );
});

// PATCH /api/v1/admin/organizers/:userId/verify
// Manual Super Admin approval/rejection of an organizer's verification status.
// Only verified organizers can request payouts anytime (subject to pre-event hold rules).
export const verifyOrganizer = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { isVerified, rejectionReason } = verifyOrganizerSchema.parse(req.body);

  const profile = await prisma.organizerProfile.findUnique({
    where: { userId },
  });

  if (!profile)
    throw new AppError(
      "Organizer profile not found for this user",
      404,
      "ORGANIZER_NOT_FOUND",
    );

  const updatedProfile = await prisma.$transaction(async (tx) => {
    const updated = await tx.organizerProfile.update({
      where: { userId },
      data: {
        isVerified,
        kycStatus: isVerified ? "VERIFIED" : "REJECTED",
        verifiedAt: isVerified ? new Date() : null,
        verifiedById: isVerified ? req.user.id : null,
        rejectionReason: isVerified
          ? null
          : rejectionReason || "Verification not approved",
      },
    });

    await tx.auditLog.create({
      data: {
        action: isVerified ? "ORGANIZER_VERIFIED" : "ORGANIZER_UNVERIFIED",
        actorId: req.user.id,
        targetUserId: userId,
        details: {
          brandName: profile.brandName,
          rejectionReason: isVerified ? null : rejectionReason || null,
        },
      },
    });

    return updated;
  });

  // [update - phase 4]
  // Notify organizer via Brevo email when manually verified by Super Admin
  if (isVerified && profile.user?.email) {
    sendOrganizerVerifiedEmail({
      toEmail: profile.user.email,
      fullName: profile.user.fullName,
      brandName: profile.brandName,
    }).catch((err) => {
      console.error("[BREVO VERIFY EMAIL ERROR]", err.message);
    });
  }

  return res.ok(
    { profile: updatedProfile },
    isVerified
      ? "Organizer verified. They can now request payouts anytime."
      : "Organizer verification status updated to rejected/unverified.",
  );
});

// GET /api/v1/admin/settings
export const getPlatformSettings = asyncHandler(async (req, res) => {
  const settings = await prisma.platformSettings.findUnique({
    where: { id: 1 },
  });
  return res.ok({ settings }, "Platform settings retrieved");
});

// PATCH /api/v1/admin/settings
// Allows Super Admin to edit the platform commission % (default 5%) and minimum payout thresholds.
// [update - phase 5]
// controllers/adminController.js (continued)
function parsePositiveBigInt(value, fieldName) {
  if (typeof value === "bigint") {
    if (value < 0n)
      throw new AppError(
        `${fieldName} cannot be negative`,
        400,
        "INVALID_SETTING",
      );
    return value;
  }
  const str = String(value ?? "").trim();
  if (!/^\d+$/.test(str)) {
    throw new AppError(
      `${fieldName} must be a non-negative integer`,
      400,
      "INVALID_SETTING",
    );
  }
  return BigInt(str);
}

export const updatePlatformSettings = asyncHandler(async (req, res) => {
  const body = req.body || {};

  // Support both camelCase and snake_case for verifiedPreEventCapPct
  const rawVerifiedCap =
    body.verifiedPreEventCapPct !== undefined
      ? body.verifiedPreEventCapPct
      : body.verified_pre_event_cap_pct;

  const data = {};

  if (body.platformFeePercent !== undefined) {
    data.platformFeePercent = parsePercentage(
      body.platformFeePercent,
      "platformFeePercent",
      50,
    );
  }

  if (rawVerifiedCap !== undefined) {
    data.verifiedPreEventCapPct = parsePercentage(
      rawVerifiedCap,
      "verifiedPreEventCapPct",
      100,
    );
  }

  if (body.escrowHoldHours !== undefined) {
    data.escrowHoldHours = parseNonNegativeInt(
      body.escrowHoldHours,
      "escrowHoldHours",
      720,
    );
  }

  if (body.cancellationRefundFeePercent !== undefined) {
    data.cancellationRefundFeePercent = parsePercentage(
      body.cancellationRefundFeePercent,
      "cancellationRefundFeePercent",
      50,
    );
  }

  if (body.minOrganizerPayoutKobo !== undefined) {
    data.minOrganizerPayoutKobo = parsePositiveBigInt(
      body.minOrganizerPayoutKobo,
      "minOrganizerPayoutKobo",
    );
  }

  if (body.minAffiliatePayoutKobo !== undefined) {
    data.minAffiliatePayoutKobo = parsePositiveBigInt(
      body.minAffiliatePayoutKobo,
      "minAffiliatePayoutKobo",
    );
  }

  if (body.paystackTransferFeeKobo !== undefined) {
    data.paystackTransferFeeKobo = parsePositiveBigInt(
      body.paystackTransferFeeKobo,
      "paystackTransferFeeKobo",
    );
  }

  if (body.stampDutyThresholdKobo !== undefined) {
    data.stampDutyThresholdKobo = parsePositiveBigInt(
      body.stampDutyThresholdKobo,
      "stampDutyThresholdKobo",
    );
  }

  if (body.stampDutyKobo !== undefined) {
    data.stampDutyKobo = parsePositiveBigInt(
      body.stampDutyKobo,
      "stampDutyKobo",
    );
  }

  if (Object.keys(data).length === 0) {
    throw new AppError(
      "No valid platform settings provided",
      400,
      "EMPTY_SETTINGS_UPDATE",
    );
  }

  const existing = await prisma.platformSetting.findFirst();

  const updatedSettings = existing
    ? await prisma.platformSetting.update({
        where: { id: existing.id },
        data,
      })
    : await prisma.platformSetting.create({
        data,
      });

  return res.ok({ settings: updatedSettings }, "Platform settings updated");
});
// export const updatePlatformSettings = asyncHandler(async (req, res) => {
//   const parsed = updateSettingsSchema.parse(req.body);

//   const minOrganizerKobo = parseKoboInput(
//     parsed.minOrganizerPayoutKobo,
//     "minOrganizerPayoutKobo",
//   );
//   const minAffiliateKobo = parseKoboInput(
//     parsed.minAffiliatePayoutKobo,
//     "minAffiliatePayoutKobo",
//   );

//   const dataToUpdate = {
//     updatedById: req.user.id,
//   };

//   if (parsed.platformFeePercent !== undefined) {
//     dataToUpdate.platformFeePercent = parsed.platformFeePercent;
//   }
//   if (minOrganizerKobo !== undefined) {
//     dataToUpdate.minOrganizerPayoutKobo = minOrganizerKobo;
//   }
//   if (minAffiliateKobo !== undefined) {
//     dataToUpdate.minAffiliatePayoutKobo = minAffiliateKobo;
//   }
//   if (parsed.escrowHoldHours !== undefined) {
//     dataToUpdate.escrowHoldHours = parsed.escrowHoldHours;
//   }
//   if (parsed.verifiedPreEventCapPct !== undefined) {
//     dataToUpdate.verifiedPreEventCapPct = parsed.verifiedPreEventCapPct;
//   }

//   const updatedSettings = await prisma.$transaction(async (tx) => {
//     const settings = await tx.platformSettings.upsert({
//       where: { id: 1 },
//       update: dataToUpdate,
//       create: {
//         id: 1,
//         platformFeePercent: parsed.platformFeePercent ?? 5.0,
//         minOrganizerPayoutKobo: minOrganizerKobo ?? 500000n,
//         minAffiliatePayoutKobo: minAffiliateKobo ?? 200000n,
//         escrowHoldHours: parsed.escrowHoldHours ?? 24,
//         verifiedPreEventCapPct: parsed.verifiedPreEventCapPct ?? 70,
//         updatedById: req.user.id,
//       },
//     });

//     await tx.auditLog.create({
//       data: {
//         action: "SETTINGS_UPDATED",
//         actorId: req.user.id,
//         details: {
//           platformFeePercent: settings.platformFeePercent,
//           minOrganizerPayoutKobo: settings.minOrganizerPayoutKobo.toString(),
//           minAffiliatePayoutKobo: settings.minAffiliatePayoutKobo.toString(),
//         },
//       },
//     });

//     return settings;
//   });

//   return res.ok({ settings: updatedSettings }, "Platform settings updated");
// });

// [UPDATE] - PHASE 4
// GET /api/v1/admin/payouts?status=PENDING

export const listAllPayouts = asyncHandler(async (req, res) => {
  const status = String(req.query.status || "")
    .trim()
    .toUpperCase();
  const where = status && status !== "ALL" ? { status } : {};

  const [organizerPayouts, affiliatePayouts] = await Promise.all([
    prisma.payout.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        organizer: { select: { brandName: true, isVerified: true } },
        event: { select: { title: true, slug: true } },
      },
    }),
    prisma.affiliatePayout.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        affiliate: { select: { fullName: true, email: true } },
      },
    }),
  ]);

  return res.ok({ organizerPayouts, affiliatePayouts }, "Payout queues loaded");
});
