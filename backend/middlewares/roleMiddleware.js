// middleware/roleMiddleware.js
// Restricts routes to users holding at least one of the allowed roles.
// Example: requireRole("SUPER_ADMIN") or requireRole("ORGANIZER", "SUPER_ADMIN")
import { AppError } from "../utils/AppError.js";

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !Array.isArray(req.user.roles)) {
      return next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
    }

    const hasPermission = req.user.roles.some((role) =>
      allowedRoles.includes(role),
    );
    if (!hasPermission) {
      return next(
        new AppError(
          "You do not have permission to perform this action",
          403,
          "FORBIDDEN",
        ),
      );
    }

    next();
  };
}
