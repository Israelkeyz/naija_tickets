// controllers/authController.js
// Authentication endpoints: register, login, refresh, logout, and current session profile.
import bcrypt from "bcryptjs";
import { z } from "zod";
import prisma from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../utils/jwt.js";
import { normalizeNigerianPhone } from "../utils/phone.js";

// Validation schemas using Zod
const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120),
  email: z.string().trim().email("Please provide a valid email address"),
  phone: z.string().trim().optional().nullable(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  // Optional opt-in to become an AFFILIATE right away (ATTENDEE is always included)
  joinAsAffiliate: z.boolean().optional().default(false),
});

const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

// Helper to strip passwordHash before sending user object in responses
function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, tokenVersion, ...safeUser } = user;
  return safeUser;
}

// POST /api/v1/auth/register
export const register = asyncHandler(async (req, res) => {
  const parsed = registerSchema.parse(req.body);
  const normalizedEmail = parsed.email.toLowerCase();

  let normalizedPhone = null;
  if (parsed.phone) {
    normalizedPhone = normalizeNigerianPhone(parsed.phone);
    if (!normalizedPhone) {
      throw new AppError(
        "Invalid Nigerian phone number format (e.g. 08012345678 or +2348012345678)",
        400,
        "INVALID_PHONE",
      );
    }
  }

  // Check if email already exists
  const existingEmail = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });
  if (existingEmail) {
    throw new AppError(
      "An account with this email already exists",
      409,
      "EMAIL_IN_USE",
    );
  }

  // Check if phone already exists
  if (normalizedPhone) {
    const existingPhone = await prisma.user.findUnique({
      where: { phone: normalizedPhone },
    });
    if (existingPhone) {
      throw new AppError(
        "This phone number is already linked to another account",
        409,
        "PHONE_IN_USE",
      );
    }
  }

  const passwordHash = await bcrypt.hash(parsed.password, 12);

  // Every user starts with ATTENDEE; optionally include AFFILIATE
  const roles = parsed.joinAsAffiliate
    ? ["ATTENDEE", "AFFILIATE"]
    : ["ATTENDEE"];

  const user = await prisma.user.create({
    data: {
      fullName: parsed.fullName,
      email: normalizedEmail,
      phone: normalizedPhone,
      passwordHash,
      roles,
    },
  });

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  return res.created(
    {
      user: sanitizeUser(user),
      tokens: {
        accessToken,
        refreshToken,
      },
    },
    "Account created successfully",
  );
});

// POST /api/v1/auth/login
export const login = asyncHandler(async (req, res) => {
  const parsed = loginSchema.parse(req.body);
  const normalizedEmail = parsed.email.toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: {
      organizerProfile: true,
    },
  });

  if (!user) {
    throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  // Prevent disabled/fraudulent accounts from logging in
  if (!user.isActive) {
    throw new AppError(
      user.disabledReason
        ? `Account disabled: ${user.disabledReason}`
        : "Your account has been disabled. Contact support.",
      403,
      "ACCOUNT_DISABLED",
    );
  }

  const isPasswordValid = await bcrypt.compare(
    parsed.password,
    user.passwordHash,
  );
  if (!isPasswordValid) {
    throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  return res.ok(
    {
      user: sanitizeUser(user),
      tokens: {
        accessToken,
        refreshToken,
      },
    },
    "Logged in successfully",
  );
});

// POST /api/v1/auth/refresh
export const refresh = asyncHandler(async (req, res) => {
  const parsed = refreshSchema.parse(req.body);
  const decoded = verifyRefreshToken(parsed.refreshToken);

  if (decoded.type !== "refresh" || !decoded.sub) {
    throw new AppError("Invalid refresh token", 401, "INVALID_REFRESH_TOKEN");
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
  });

  if (!user || !user.isActive || decoded.tv !== user.tokenVersion) {
    throw new AppError(
      "Refresh token is no longer valid",
      401,
      "REFRESH_REVOKED",
    );
  }

  const accessToken = signAccessToken(user);
  const nextRefreshToken = signRefreshToken(user);

  return res.ok(
    {
      tokens: {
        accessToken,
        refreshToken: nextRefreshToken,
      },
    },
    "Token refreshed",
  );
});

// POST /api/v1/auth/logout
// Increments tokenVersion in DB so existing refresh/access tokens for this user are revoked.
export const logout = asyncHandler(async (req, res) => {
  await prisma.user.update({
    where: { id: req.user.id },
    data: { tokenVersion: { increment: 1 } },
  });

  return res.ok(null, "Logged out successfully");
});

// GET /api/v1/auth/me
export const getMe = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: {
      organizerProfile: true,
    },
  });

  return res.ok({ user: sanitizeUser(user) }, "Current user profile fetched");
});
