// controllers/gateController.js
// Usher Gate Mode controller: PIN authentication, offline ticket manifest,
// manual code / QR lookup, and conflict-safe check-in / offline batch sync.
import { z } from "zod";
import prisma from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { signUsherToken } from "../utils/jwt.js";
import { parseAndVerifyTicketInput } from "../utils/ticketCode.js";

const gateAuthSchema = z.object({
  eventSlug: z.string().trim().min(1, "eventSlug is required"),
  gatePin: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Gate PIN must be a 6-digit number"),
  usherName: z
    .string()
    .trim()
    .min(2, "Please enter your usher/gate name")
    .max(80),
});

const lookupSchema = z.object({
  // Accepts either a raw QR payload string OR a plain ticket code like "NG-84K9-M7"
  codeOrQr: z.string().trim().min(2, "Ticket code or QR payload is required"),
});

const singleScanItemSchema = z.object({
  // Unique client scan ID so retrying a failed sync request never double-applies the same scan
  clientScanId: z.string().trim().min(1).max(100).optional(),
  // Accepts either plain ticket code ("NG-84K9-M7") or full signed QR JSON string
  codeOrQr: z.string().trim().min(2, "Ticket code or QR data is required"),
  // How many guests from this ticket to admit now (defaults to remaining admissions on ticket)
  admitQuantity: z.number().int().min(1).max(100).optional(),
  // Optional explicit mode override ("QR_SCAN" | "MANUAL_CODE"); auto-detected if omitted
  method: z.enum(["QR_SCAN", "MANUAL_CODE"]).optional(),
  // Timestamp when the usher scanned/approved it on their device (vital for offline sync)
  scannedAt: z.string().datetime().optional(),
});

const syncBatchSchema = z.object({
  scans: z
    .array(singleScanItemSchema)
    .min(1, "Provide at least one check-in scan to sync")
    .max(500),
});

// POST /api/v1/gate/auth
// Ushers authenticate with eventSlug + 6-digit PIN + usherName (no user login required).
export const authenticateGateUsher = asyncHandler(async (req, res) => {
  const { eventSlug, gatePin, usherName } = gateAuthSchema.parse(req.body);

  const event = await prisma.event.findUnique({
    where: { slug: eventSlug },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      venueName: true,
      startTime: true,
      endTime: true,
      gatePin: true,
      gatePinExpiresAt: true,
    },
  });

  if (!event) 
    throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");
  

  if (event.status === "CANCELLED") 
    throw new AppError("This event has been cancelled", 403, "EVENT_CANCELLED");
  

  if (!event.gatePin || event.gatePin !== gatePin) 
    throw new AppError(
      "Invalid Gate PIN for this event",
      401,
      "INVALID_GATE_PIN",
    );
  

  if (event.gatePinExpiresAt && new Date(event.gatePinExpiresAt) < new Date()) {
    throw new AppError("This Gate PIN has expired", 401, "GATE_PIN_EXPIRED");
  }

  const gateToken = signUsherToken({
    eventId: event.id,
    eventSlug: event.slug,
    usherName,
  });

  return res.ok(
    {
      gateToken,
      usher: {
        name: usherName,
        role: "USHER",
      },
      event: {
        id: event.id,
        title: event.title,
        slug: event.slug,
        venueName: event.venueName,
        startTime: event.startTime,
        endTime: event.endTime,
      },
    },
    "Usher Gate session started",
  );
});

// GET /api/v1/gate/manifest?since=2026-12-20T18:00:00.000Z
// Returns lean ticket records so the React PWA can cache them in IndexedDB for offline use.
export const getGateManifest = asyncHandler(async (req, res) => {
  const { eventId } = req.gate;
  const sinceParam = req.query.since ? new Date(String(req.query.since)) : null;

  const where = {
    eventId,
    status: { in: ["VALID", "CHECKED_IN"] }, // Excludes REVOKED or REFUNDED tickets
  };

  if (sinceParam && !Number.isNaN(sinceParam.getTime())) {
    where.checkedInAt = { gte: sinceParam };
  }

  const tickets = await prisma.ticket.findMany({
    where,
    orderBy: { ticketCode: "asc" },
    select: {
      id: true,
      ticketCode: true,
      holderName: true,
      admitsCount: true,
      checkedInCount: true,
      status: true,
      checkedInAt: true,
      checkedInBy: true,
      ticketTier: {
        select: {
          name: true,
          tierCategory: true,
        },
      },
    },
  });

  const manifest = tickets.map((t) => ({
    id: t.id,
    ticketCode: t.ticketCode,
    holderName: t.holderName,
    tierName: t.ticketTier?.name || "Standard",
    tierCategory: t.ticketTier?.tierCategory || "SINGLE",
    admitsCount: t.admitsCount,
    checkedInCount: t.checkedInCount,
    remainingAdmissions: Math.max(0, t.admitsCount - t.checkedInCount),
    status: t.status,
    checkedInAt: t.checkedInAt,
    checkedInBy: t.checkedInBy,
  }));

  return res.ok(
    {
      eventId,
      serverTime: new Date().toISOString(),
      ticketCount: manifest.length,
      tickets: manifest,
    },
    "Gate ticket manifest loaded",
  );
});

// POST /api/v1/gate/lookup
// Inspects a ticket by manual code (e.g. "NG-84K9-M7") or QR scan before approving check-in.
export const lookupTicketAtGate = asyncHandler(async (req, res) => {
  const { codeOrQr } = lookupSchema.parse(req.body);
  const parsedInput = parseAndVerifyTicketInput(codeOrQr);

  if (parsedInput.eventId && parsedInput.eventId !== req.gate.eventId) 
    return res.ok(
      {
        found: false,
        verdict: "EVENT_MISMATCH",
        message: "This QR code belongs to a different event",
      },
      "Ticket belongs to another event",
    );
  

  if (parsedInput.mode === "QR_SCAN" && !parsedInput.validSignature) 
    return res.ok(
      {
        found: false,
        verdict: "INVALID_QR_SIGNATURE",
        message:
          "QR signature failed verification. Ask attendee for their ticket code or check order.",
      },
      "Invalid QR signature",
    );
  

  const ticket = await prisma.ticket.findUnique({
    where: { ticketCode: parsedInput.ticketCode },
    include: {
      ticketTier: { select: { name: true, tierCategory: true } },
    },
  });

  if (!ticket || ticket.eventId !== req.gate.eventId) {
    return res.ok(
      {
        found: false,
        verdict: "NOT_FOUND",
        ticketCode: parsedInput.ticketCode,
        message: `No valid ticket found with code ${parsedInput.ticketCode} for this event`,
      },
      "Ticket not found",
    );
  }

  const remainingAdmissions = Math.max(
    0,
    ticket.admitsCount - ticket.checkedInCount,
  );

  return res.ok(
    {
      found: true,
      verdict:
        ticket.status === "REVOKED" || ticket.status === "REFUNDED"
          ? ticket.status
          : remainingAdmissions === 0
            ? "ALREADY_CHECKED_IN"
            : "READY_TO_CHECK_IN",
      ticket: {
        id: ticket.id,
        ticketCode: ticket.ticketCode,
        holderName: ticket.holderName,
        tierName: ticket.ticketTier?.name || "Standard",
        tierCategory: ticket.ticketTier?.tierCategory || "SINGLE",
        admitsCount: ticket.admitsCount,
        checkedInCount: ticket.checkedInCount,
        remainingAdmissions,
        status: ticket.status,
        checkedInAt: ticket.checkedInAt,
        checkedInBy: ticket.checkedInBy,
      },
    },
    "Ticket lookup complete",
  );
});

// POST /api/v1/gate/sync
// Processes single online check-ins OR offline queued batches (QR scans + manual ticket codes).
// Uses row-level locking (FOR UPDATE) and earliest-timestamp conflict resolution.
export const syncGateCheckins = asyncHandler(async (req, res) => {
  const { scans } = syncBatchSchema.parse(req.body);
  const { eventId, usherName } = req.gate;

  const results = [];

  for (const scan of scans) {
    const parsedInput = parseAndVerifyTicketInput(scan.codeOrQr);
    const method = scan.method || parsedInput.mode;
    const scannedAtDate = scan.scannedAt
      ? new Date(scan.scannedAt)
      : new Date();

    // Reject QR payloads belonging to a different event, but still log the invalid checkin attempt
    if (parsedInput.eventId && parsedInput.eventId !== eventId) {
      await prisma.gateCheckinLog.create({
        data: {
          eventId,
          ticketCode: parsedInput.ticketCode || "UNKNOWN",
          usherName,
          method,
          admittedQty: 0,
          outcome: "EVENT_MISMATCH",
          scannedAt: scannedAtDate,
        },
      });

      results.push({
        clientScanId: scan.clientScanId || null,
        ticketCode: parsedInput.ticketCode,
        method,
        outcome: "EVENT_MISMATCH",
        message: "QR code is for a different event",
      });
      continue;
    }

    // Reject tampered/forged QR payloads
    if (parsedInput.mode === "QR_SCAN" && !parsedInput.validSignature) {
      await prisma.gateCheckinLog.create({
        data: {
          eventId,
          ticketCode: parsedInput.ticketCode || "TAMPERED_QR",
          usherName,
          method,
          admittedQty: 0,
          outcome: "INVALID_CODE",
          scannedAt: scannedAtDate,
        },
      });

      results.push({
        clientScanId: scan.clientScanId || null,
        ticketCode: parsedInput.ticketCode,
        method,
        outcome: "INVALID_CODE",
        message: "Invalid or forged QR signature",
      });
      continue;
    }

    // Run atomic check-in per ticket with row-level lock to prevent race conditions
    const scanOutcome = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw`
        SELECT id, event_id, ticket_code, holder_name, admits_count,
               checked_in_count, status, checked_in_at, checked_in_by
        FROM tickets
        WHERE ticket_code = ${parsedInput.ticketCode}
        FOR UPDATE
      `;

      const ticket = rows[0];

      if (!ticket || ticket.event_id !== eventId) {
        await tx.gateCheckinLog.create({
          data: {
            eventId,
            ticketCode: parsedInput.ticketCode,
            usherName,
            method,
            admittedQty: 0,
            outcome: "INVALID_CODE",
            scannedAt: scannedAtDate,
          },
        });

        return {
          clientScanId: scan.clientScanId || null,
          ticketCode: parsedInput.ticketCode,
          method,
          outcome: "INVALID_CODE",
          message: `Ticket code ${parsedInput.ticketCode} not found for this event`,
        };
      }

      if (ticket.status === "REVOKED" || ticket.status === "REFUNDED") {
        await tx.gateCheckinLog.create({
          data: {
            eventId,
            ticketId: ticket.id,
            ticketCode: ticket.ticket_code,
            usherName,
            method,
            admittedQty: 0,
            outcome: ticket.status,
            scannedAt: scannedAtDate,
          },
        });

        return {
          clientScanId: scan.clientScanId || null,
          ticketCode: ticket.ticket_code,
          holderName: ticket.holder_name,
          method,
          outcome: ticket.status,
          message: `Ticket is ${ticket.status.toLowerCase()} and not valid for entry`,
        };
      }

      const currentCheckedIn = Number(ticket.checked_in_count);
      const totalAdmits = Number(ticket.admits_count);
      const remaining = Math.max(0, totalAdmits - currentCheckedIn);

      // If all admissions on this ticket (or table) are already used
      if (remaining <= 0) {
        const isOfflineConflict =
          ticket.checked_in_at &&
          new Date(ticket.checked_in_at) > scannedAtDate;

        const outcome = isOfflineConflict
          ? "CONFLICT_IGNORED"
          : "ALREADY_CHECKED_IN";

        await tx.gateCheckinLog.create({
          data: {
            eventId,
            ticketId: ticket.id,
            ticketCode: ticket.ticket_code,
            usherName,
            method,
            admittedQty: 0,
            outcome,
            scannedAt: scannedAtDate,
          },
        });

        return {
          clientScanId: scan.clientScanId || null,
          ticketCode: ticket.ticket_code,
          holderName: ticket.holder_name,
          admitsCount: totalAdmits,
          checkedInCount: currentCheckedIn,
          remainingAdmissions: 0,
          checkedInAt: ticket.checked_in_at,
          checkedInBy: ticket.checked_in_by,
          method,
          outcome,
          message: `Already checked in (${currentCheckedIn}/${totalAdmits}) at ${
            ticket.checked_in_at
              ? new Date(ticket.checked_in_at).toISOString()
              : "earlier"
          } by ${ticket.checked_in_by || "usher"}`,
        };
      }

      // Admit requested quantity (defaulting to all remaining admissions on the pass)
      const desiredQty = scan.admitQuantity
        ? Math.min(scan.admitQuantity, remaining)
        : remaining;
      const nextCheckedInCount = currentCheckedIn + desiredQty;
      const nextStatus =
        nextCheckedInCount >= totalAdmits ? "CHECKED_IN" : "VALID";

      // If an offline scan occurred earlier than the stored checked_in_at, keep the earlier timestamp
      const effectiveCheckedInAt =
        ticket.checked_in_at && new Date(ticket.checked_in_at) < scannedAtDate
          ? ticket.checked_in_at
          : scannedAtDate;

      const updatedTicket = await tx.ticket.update({
        where: { id: ticket.id },
        data: {
          checkedInCount: nextCheckedInCount,
          status: nextStatus,
          checkedInAt: effectiveCheckedInAt,
          checkedInBy: usherName,
        },
      });

      await tx.gateCheckinLog.create({
        data: {
          eventId,
          ticketId: ticket.id,
          ticketCode: ticket.ticket_code,
          usherName,
          method,
          admittedQty: desiredQty,
          outcome: "APPROVED",
          scannedAt: scannedAtDate,
        },
      });

      return {
        clientScanId: scan.clientScanId || null,
        ticketCode: updatedTicket.ticketCode,
        holderName: updatedTicket.holderName,
        admitsCount: updatedTicket.admitsCount,
        checkedInCount: updatedTicket.checkedInCount,
        remainingAdmissions: Math.max(
          0,
          updatedTicket.admitsCount - updatedTicket.checkedInCount,
        ),
        checkedInAt: updatedTicket.checkedInAt,
        checkedInBy: updatedTicket.checkedInBy,
        method,
        admittedQty: desiredQty,
        outcome: "APPROVED",
        message: `Approved check-in for ${desiredQty} guest(s) (${updatedTicket.checkedInCount}/${updatedTicket.admitsCount} admitted)`,
      };
    });

    results.push(scanOutcome);
  }

  return res.ok(
    {
      eventId,
      usherName,
      syncedCount: results.length,
      results,
    },
    "Gate check-ins synced",
  );
});
