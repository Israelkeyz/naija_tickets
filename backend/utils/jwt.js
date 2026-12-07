// utils/jwt.js
// Generates and verifies short-lived access tokens and longer-lived refresh tokens.
import jwt from "jsonwebtoken";
import { envConfig } from "../config/env.js";

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      roles: user.roles,
      tv: user.tokenVersion,
      type: "access",
    },
    envConfig.jwtAccessSecret,
    { expiresIn: envConfig.jwtAccessExpiresIn },
  );
}

export function signRefreshToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      tv: user.tokenVersion,
      type: "refresh",
    },
    envConfig.jwtRefreshSecret,
    { expiresIn: envConfig.jwtRefreshExpiresIn },
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, envConfig.jwtAccessSecret);
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, envConfig.jwtRefreshSecret);
}

// [UPDATE]

// Scoped token issued to a Gate Usher after entering the 6-digit Event PIN.
// Valid for 18 hours so it covers full overnight Nigerian shows/concerts.
export function signUsherToken({ eventId, eventSlug, usherName }) {
  return jwt.sign(
    {
      role: "USHER",
      eventId,
      eventSlug,
      usherName,
      type: "usher_gate",
    },
    envConfig.jwtAccessSecret,
    { expiresIn: "18h" },
  );
}

export function verifyUsherToken(token) {
  return jwt.verify(token, envConfig.jwtAccessSecret);
}
