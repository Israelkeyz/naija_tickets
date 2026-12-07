// middleware/authMiddleware.js
// Authenticates Bearer access tokens and enforces active account status.
import prisma from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { verifyAccessToken } from "../utils/jwt.js";

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new AppError(
        "Authentication token is missing",
        401,
        "UNAUTHORIZED",
      );
    }

    const token = authHeader.split(" ")[1]?.trim();
    if (!token) {
      throw new AppError(
        "Authentication token is malformed",
        401,
        "UNAUTHORIZED",
      );
    }

    // Verify JWT signature and expiration
    const decoded = verifyAccessToken(token);
    if (decoded.type !== "access" || !decoded.sub) {
      throw new AppError("Invalid token type", 401, "INVALID_TOKEN");
    }

    // Fetch fresh user record so role changes, tokenVersion bumps, or account bans take effect immediately
    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        avatarUrl: true,
        roles: true,
        isActive: true,
        disabledReason: true,
        tokenVersion: true,
      },
    });

    if (!user) {
      throw new AppError("Account no longer exists", 401, "USER_NOT_FOUND");
    }

    // Block disabled users immediately
    if (!user.isActive) {
      throw new AppError(
        user.disabledReason
          ? `Account suspended: ${user.disabledReason}`
          : "Your account has been suspended by platform administration",
        403,
        "ACCOUNT_DISABLED",
      );
    }

    // Check tokenVersion so revoking sessions invalidates old tokens
    if (decoded.tv !== user.tokenVersion) {
      throw new AppError(
        "Session expired. Please log in again",
        401,
        "TOKEN_REVOKED",
      );
    }

    // Attach authenticated user to req
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
