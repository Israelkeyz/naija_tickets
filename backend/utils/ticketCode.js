// utils/ticketCode.js
// Generates short, unambiguous Nigerian ticket codes and signed QR payloads.
import crypto from "node:crypto";
import { envConfig } from "../config/env.js";

// Excludes ambiguous characters like 0, O, 1, I, L so ushers & buyers read codes easily
const SAFE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomBlock(length = 4) {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += SAFE_CHARS[bytes[i] % SAFE_CHARS.length];
  }
  return out;
}

// Example format: "NG-84K9-M7"
export function generateHumanTicketCode() {
  return `NG-${randomBlock(4)}-${randomBlock(2)}`;
}

// Example format: "ORD-NG-948210"
export function generateOrderRef() {
  const num = crypto.randomInt(100000, 999999);
  return `ORD-NG-${num}`;
}

// Creates a signed QR string that offline Usher Gate scanners can verify cryptographically
export function buildSignedQrPayload({ ticketCode, eventId, admitsCount }) {
  const message = `${eventId}:${ticketCode}:${admitsCount}`;
  const signature = crypto
    .createHmac("sha256", envConfig.qrSigningSecret)
    .update(message)
    .digest("hex")
    .slice(0, 24);

  return JSON.stringify({
    tid: ticketCode,
    eid: eventId,
    admits: admitsCount,
    sig: signature,
  });
}

// [UPDATE]

// Verifies a QR scan string (JSON payload) or plain ticket code string ("NG-XXXX-XX").
// Returns { validSignature, ticketCode, eventId, admitsCount, mode: "QR_SCAN" | "MANUAL_CODE" }.
export function parseAndVerifyTicketInput(rawInput) {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) {
    return {
      validSignature: false,
      ticketCode: "",
      eventId: null,
      admitsCount: null,
      mode: "MANUAL_CODE",
    };
  }

  // Try parsing as JSON QR payload first
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (
        parsed?.tid &&
        parsed?.eid &&
        parsed?.admits !== undefined &&
        parsed?.sig
      ) {
        const expectedSig = crypto
          .createHmac("sha256", envConfig.qrSigningSecret)
          .update(`${parsed.eid}:${parsed.tid}:${parsed.admits}`)
          .digest("hex")
          .slice(0, 24);

        const sigBuf = Buffer.from(String(parsed.sig), "utf8");
        const expBuf = Buffer.from(expectedSig, "utf8");
        const validSignature =
          sigBuf.length === expBuf.length &&
          crypto.timingSafeEqual(sigBuf, expBuf);

        return {
          validSignature,
          ticketCode: String(parsed.tid).trim().toUpperCase(),
          eventId: String(parsed.eid),
          admitsCount: Number(parsed.admits),
          mode: "QR_SCAN",
        };
      }
    } catch {
      // Malformed JSON QR string -> treat as invalid QR input
      return {
        validSignature: false,
        ticketCode: trimmed.toUpperCase(),
        eventId: null,
        admitsCount: null,
        mode: "QR_SCAN",
      };
    }
  }

  // Otherwise treat as a manually entered ticket code (e.g. "NG-84K9-M7" or "ng-84k9-m7")
  return {
    validSignature: true, // Manual code is verified directly against DB / IndexedDB ticket record
    ticketCode: trimmed.toUpperCase(),
    eventId: null,
    admitsCount: null,
    mode: "MANUAL_CODE",
  };
}
