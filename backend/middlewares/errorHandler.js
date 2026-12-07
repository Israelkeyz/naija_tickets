// middleware/errorHandler.js
import { ZodError } from "zod";
import { envConfig } from "../config/env.js";

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // 1. Zod schema validation errors (expected user input error — not an unhandled bug)
  if (err instanceof ZodError) {
    if (envConfig.nodeEnv === "development") {
      console.warn(
        `[VALIDATION_ERROR] ${req.method} ${req.originalUrl} (${err.issues.length} issue(s))`,
      );
    }

    const formattedIssues = err.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));

    return res.fail(
      "Validation failed. Please check your input fields.",
      422,
      "VALIDATION_ERROR",
      formattedIssues,
    );
  }

  // 2. Custom operational AppError
  if (err.isOperational) {
    if (envConfig.nodeEnv === "development") {
      console.warn(`[${err.code || "APP_ERROR"}] ${err.message}`);
    }

    return res.fail(
      err.message,
      err.statusCode || 400,
      err.code || "OPERATIONAL_ERROR",
      err.details || null,
    );
  }

  // 3. Log truly unexpected errors in full
  console.error("UNHANDLED ERROR:", err);

  // --- NEW: Cloudinary / network errors ---
  if (
    // err.code === "ENOTFOUND" ||
    // err.code === "ECONNREFUSED" ||
    // err.code === "ETIMEDOUT" ||
    err.hostname === "api.cloudinary.com" ||
    (err.message && err.message.includes("cloudinary"))
  ) {
    return res.fail(
      "Unable to reach image upload service. Please try again later.",
      502,
      "AVATAR_UPLOAD_FAILED",
    );
  }

  // 4. JWT errors
  if (err.name === "TokenExpiredError") {
    return res.fail("Authentication token has expired", 401, "TOKEN_EXPIRED");
  }
  if (err.name === "JsonWebTokenError") {
    return res.fail("Invalid authentication token", 401, "INVALID_TOKEN");
  }

  // 5. Prisma known request errors
  if (err.code === "P2002") {
    const targetFields = Array.isArray(err.meta?.target)
      ? err.meta.target.join(", ")
      : "field";
    return res.fail(
      `A record with that ${targetFields} already exists`,
      409,
      "DUPLICATE_RECORD",
    );
  }
  if (err.code === "P2025") {
    return res.fail("Requested record was not found", 404, "NOT_FOUND");
  }

  // 6. Fallback for unexpected internal server errors
  const message =
    envConfig.nodeEnv === "production"
      ? "Something went wrong on our end. Please try again later."
      : err.message || "Internal server error";

  return res.fail(message, 500, "INTERNAL_SERVER_ERROR");
}
