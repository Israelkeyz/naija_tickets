// middlewares/optionalAuthMiddleware.js
// Populates req.user if an Authorization Bearer token is provided,
// otherwise leaves req.user = null so guest checkout works seamlessly.
import prisma from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { verifyAccessToken } from "../utils/jwt.js";

export async function optionalAuth(req, res, next) {
  try {
    req.user = null;
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return next();
    }

    if (!authHeader.startsWith("Bearer ")) {
      throw new AppError("Malformed authorization header", 401, "UNAUTHORIZED");
    }

    const token = authHeader.split(" ")[1]?.trim();
    if (!token) {
      return next();
    }

    const decoded = verifyAccessToken(token);
    if (decoded.type !== "access" || !decoded.sub) {
      throw new AppError("Invalid token payload", 401, "INVALID_TOKEN");
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        roles: true,
        isActive: true,
        disabledReason: true,
        tokenVersion: true,
      },
    });

    if (!user || !user.isActive || decoded.tv !== user.tokenVersion) {
      throw new AppError(
        "Account inactive or session expired",
        401,
        "UNAUTHORIZED",
      );
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
