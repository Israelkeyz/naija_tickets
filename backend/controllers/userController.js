// controllers/userController.js
// User profile editing from the user dashboard.
import bcrypt from "bcryptjs";
import { z } from "zod";
import prisma from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { normalizeNigerianPhone } from "../utils/phone.js";
import { uploadBufferToCloudinary } from "../utils/cloudinaryUpload.js";

// controllers/userController.js
// Trim strings before length validation so whitespace alone does not trigger validation errors.
const emptyToUndefined = (val) => {
  if (val === undefined || val === null) return undefined;
  if (typeof val === "string" && val.trim() === "") return undefined;
  return val;
};

const updateProfileSchema = z.object({
  fullName: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(120)
      .optional(),
  ),
  phone: z.preprocess(
    (val) =>
      val === undefined ? undefined : val === null ? null : String(val).trim(),
    z.string().nullable().optional(),
  ),
  avatarUrl: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .url("Avatar URL must be a valid URL")
      .nullable()
      .optional(),
  ),
  currentPassword: z.preprocess(
    (val) =>
      val === undefined || val === null || val === "" ? undefined : String(val),
    z.string().optional(),
  ),
  newPassword: z.preprocess(
    (val) =>
      val === undefined || val === null || val === "" ? undefined : String(val),
    z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(128)
      .optional(),
  ),
});
// const updateProfileSchema = z.object({
//   fullName: z
//     .string()
//     .trim()
//     .min(2, "Full name must be at least 2 characters")
//     .max(120)
//     .optional(),
//   phone: z.string().trim().nullable().optional(),
//   avatarUrl: z
//     .string()
//     .trim()
//     .url("Avatar URL must be a valid URL")
//     .nullable()
//     .optional(),
//   // Optional password change fields
//   currentPassword: z.string().optional(),
//   newPassword: z
//     .string()
//     .min(8, "New password must be at least 8 characters")
//     .max(128)
//     .optional(),
// });

// PATCH /api/v1/users/me
export const updateMyProfile = asyncHandler(async (req, res) => {
  const parsed = updateProfileSchema.parse(req.body);

  const existingUser = await prisma.user.findUnique({
    where: { id: req.user.id },
  });

  if (!existingUser)
    throw new AppError("User not found", 404, "USER_NOT_FOUND");

  let nextAvatarUrl = parsed.avatarUrl;
  if (req.file) {
    nextAvatarUrl = await uploadBufferToCloudinary(
      req.file,
      "naija_tickets/avatars",
    );
  }

  const updateData = {};

  if (parsed.fullName !== undefined) {
    updateData.fullName = parsed.fullName;
  }

  if (parsed.avatarUrl !== undefined) {
    updateData.avatarUrl = parsed.avatarUrl;
  }

  // Validate and normalize Nigerian phone number if provided
  if (parsed.phone !== undefined) {
    if (parsed.phone === null || parsed.phone === "") {
      updateData.phone = null;
    } else {
      const normalized = normalizeNigerianPhone(parsed.phone);
      if (!normalized) {
        throw new AppError(
          "Please enter a valid Nigerian phone number (e.g. 08012345678)",
          400,
          "INVALID_PHONE",
        );
      }

      // Ensure no other user already uses this phone number
      const phoneOwner = await prisma.user.findFirst({
        where: {
          phone: normalized,
          NOT: { id: existingUser.id },
        },
      });
      if (phoneOwner) {
        throw new AppError(
          "Phone number is already in use by another account",
          409,
          "PHONE_IN_USE",
        );
      }

      updateData.phone = normalized;
    }
  }

  // Handle password change safely if newPassword is provided
  if (parsed.newPassword) {
    if (!parsed.currentPassword) {
      throw new AppError(
        "Current password is required to set a new password",
        400,
        "CURRENT_PASSWORD_REQUIRED",
      );
    }

    const matchesCurrent = await bcrypt.compare(
      parsed.currentPassword,
      existingUser.passwordHash,
    );
    if (!matchesCurrent) {
      throw new AppError(
        "Current password is incorrect",
        400,
        "WRONG_CURRENT_PASSWORD",
      );
    }

    updateData.passwordHash = await bcrypt.hash(parsed.newPassword, 12);
    updateData.tokenVersion = { increment: 1 }; // Invalidate old tokens after password change
  }

  if (nextAvatarUrl !== undefined) {
    updateData.avatarUrl = nextAvatarUrl;
  }

  const updatedUser = await prisma.user.update({
    where: { id: existingUser.id },
    data: updateData,
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      avatarUrl: true,
      roles: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return res.ok({ user: updatedUser }, "Profile updated successfully");
});

// [UPDATE]

// GET /api/v1/users/me/tickets
// Returns all tickets across orders linked to req.user.id OR matching req.user.email.
export const getMyTickets = asyncHandler(async (req, res) => {
  const orders = await prisma.order.findMany({
    where: {
      status: { in: ["PAID", "REFUNDED"] },
      OR: [
        { userId: req.user.id },
        { buyerEmail: { equals: req.user.email, mode: "insensitive" } },
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          slug: true,
          category: true,
          bannerUrl: true,
          state: true,
          city: true,
          venueName: true,
          venueAddress: true,
          startTime: true,
          endTime: true,
          status: true,
        },
      },
      tickets: {
        orderBy: { createdAt: "asc" },
        include: {
          ticketTier: {
            select: {
              id: true,
              name: true,
              tierCategory: true,
              admitsCount: true,
            },
          },
        },
      },
    },
  });

  // Flatten tickets with event & order context for easy rendering in the user dashboard
  const tickets = orders.flatMap((order) =>
    order.tickets.map((t) => ({
      id: t.id,
      ticketCode: t.ticketCode,
      qrPayload: t.qrPayload,
      holderName: t.holderName,
      admitsCount: t.admitsCount,
      checkedInCount: t.checkedInCount,
      remainingAdmissions: Math.max(0, t.admitsCount - t.checkedInCount),
      status: t.status,
      checkedInAt: t.checkedInAt,
      tier: t.ticketTier,
      order: {
        id: order.id,
        orderRef: order.orderRef,
        paidAt: order.paidAt,
        totalPaidKobo: order.totalPaidKobo,
      },
      event: order.event,
    })),
  );

  return res.ok(
    {
      tickets,
      totalTickets: tickets.length,
      ordersCount: orders.length,
    },
    "User tickets retrieved",
  );
});
