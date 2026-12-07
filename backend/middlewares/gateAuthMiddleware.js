// middlewares/gateAuthMiddleware.js
// Authenticates scoped Usher Gate tokens for /api/v1/gate/* endpoints.
import prisma from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { verifyUsherToken } from "../utils/jwt.js";

export async function requireGateAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new AppError(
        "Gate session token is required",
        401,
        "GATE_UNAUTHORIZED",
      );
    }

    const token = authHeader.split(" ")[1]?.trim();
    const decoded = verifyUsherToken(token);

    if (
      decoded.type !== "usher_gate" ||
      decoded.role !== "USHER" ||
      !decoded.eventId
    ) {
      throw new AppError(
        "Invalid gate session token",
        401,
        "INVALID_GATE_TOKEN",
      );
    }

    // Confirm event still exists and is not cancelled
    const event = await prisma.event.findUnique({
      where: { id: decoded.eventId },
      select: { id: true, title: true, slug: true, status: true },
    });

    if (!event) {
      throw new AppError("Associated event not found", 404, "EVENT_NOT_FOUND");
    }

    if (event.status === "CANCELLED") {
      throw new AppError(
        "This event has been cancelled; gate check-in is closed",
        403,
        "EVENT_CANCELLED",
      );
    }

    req.gate = {
      eventId: event.id,
      eventTitle: event.title,
      eventSlug: event.slug,
      usherName: decoded.usherName,
    };

    next();
  } catch (err) {
    next(err);
  }
}
