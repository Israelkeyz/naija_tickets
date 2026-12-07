// utils/brevoEmail.js
// Transactional email helpers powered by Brevo HTTP API (v3/smtp/email).
import { envConfig } from "../config/env.js";

function formatNairaFromKobo(koboValue) {
  const naira = Number(BigInt(koboValue || 0n)) / 100;
  return `₦${naira.toLocaleString("en-NG", { minimumFractionDigits: 2 })}`;
}

// Low-level sender using Brevo v3 SMTP API
async function sendBrevoEmail({ toEmail, toName, subject, htmlContent }) {
  if (!envConfig.brevoApiKey) {
    console.log(`[BREVO DEV SKIP] Would send "${subject}" to ${toEmail}`);
    return { skipped: true };
  }

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": envConfig.brevoApiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: envConfig.brevoSenderName,
          email: envConfig.brevoSenderEmail,
        },
        to: [{ email: toEmail, name: toName || toEmail }],
        subject,
        htmlContent,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error(
        `[BREVO ERROR] Failed sending "${subject}" to ${toEmail}:`,
        errText,
      );
      return { sent: false, error: errText };
    }

    const data = await response.json();
    return { sent: true, messageId: data.messageId };
  } catch (err) {
    console.error(
      `[BREVO EXCEPTION] Failed sending "${subject}" to ${toEmail}:`,
      err.message,
    );
    return { sent: false, error: err.message };
  }
}

// 1. Sends order receipt + human-readable ticket codes + link to view QR passes
export async function sendOrderTicketsEmail({ order, event, tickets }) {
  const ticketViewUrl = `${envConfig.clientUrl}/orders/${order.orderRef}/tickets?email=${encodeURIComponent(
    order.buyerEmail,
  )}`;

  const ticketRowsHtml = tickets
    .map(
      (t) => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb;font-family:monospace;font-size:15px;font-weight:bold;color:#111827;">
          ${t.ticketCode}
        </td>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb;color:#374151;">
          ${t.holderName}
        </td>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb;color:#374151;">
          Admits ${t.admitsCount}
        </td>
      </tr>`,
    )
    .join("");

  const htmlContent = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#1f2937;">
      <h2 style="color:#059669;">Your Tickets for ${event.title}</h2>
      <p>Hi <strong>${order.buyerName}</strong>,</p>
      <p>Your payment of <strong>${formatNairaFromKobo(order.totalPaidKobo)}</strong> (Order Ref: <strong>${order.orderRef}</strong>) is confirmed.</p>

      <div style="background:#f9fafb;padding:14px;border-radius:8px;margin:16px 0;">
        <p style="margin:4px 0;"><strong>Venue:</strong> ${event.venueName}, ${event.city}, ${event.state}</p>
        <p style="margin:4px 0;"><strong>Address:</strong> ${event.venueAddress}</p>
        <p style="margin:4px 0;"><strong>Starts:</strong> ${new Date(event.startTime).toUTCString()}</p>
      </div>

      <p>Present your QR pass or read out your <strong>Ticket Code</strong> below to the usher at the gate:</p>

      <table style="width:100%;border-collapse:collapse;margin:16px 0;">
        <thead>
          <tr style="background:#f3f4f6;text-align:left;">
            <th style="padding:10px;">Ticket Code</th>
            <th style="padding:10px;">Holder</th>
            <th style="padding:10px;">Entry</th>
          </tr>
        </thead>
        <tbody>${ticketRowsHtml}</tbody>
      </table>

      <p style="margin-top:20px;">
        <a href="${ticketViewUrl}" style="background:#059669;color:#ffffff;padding:12px 20px;text-decoration:none;border-radius:6px;font-weight:bold;">
          View & Download QR Passes
        </a>
      </p>
    </div>
  `;

  return sendBrevoEmail({
    toEmail: order.buyerEmail,
    toName: order.buyerName,
    subject: `Your Tickets: ${event.title} (${order.orderRef})`,
    htmlContent,
  });
}

// 2. Sends cancellation & refund breakdown notice to ticket buyers
export async function sendEventCancelledRefundEmail({
  toEmail,
  buyerName,
  eventTitle,
  orderRef,
  refundedAmountKobo,
  feeDeductedKobo,
  reason,
}) {
  const htmlContent = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#1f2937;">
      <h2 style="color:#dc2626;">Event Cancelled: ${eventTitle}</h2>
      <p>Hi <strong>${buyerName}</strong>,</p>
      <p>We regret to inform you that <strong>${eventTitle}</strong> has been cancelled${
        reason ? ` (${reason})` : ""
      }.</p>
      <p>Your refund for order <strong>${orderRef}</strong> has been initiated:</p>
      <ul>
        <li><strong>Refund Amount:</strong> ${formatNairaFromKobo(refundedAmountKobo)}</li>
        <li><strong>Non-Refundable Gateway Fee Deducted:</strong> ${formatNairaFromKobo(feeDeductedKobo)}</li>
      </ul>
      <p>Funds typically reflect in your bank account within 1–5 business days depending on your bank.</p>
    </div>
  `;

  return sendBrevoEmail({
    toEmail,
    toName: buyerName,
    subject: `Event Cancelled & Refund Initiated: ${eventTitle}`,
    htmlContent,
  });
}

// 3. Sends notification when Super Admin approves an Organizer's KYC verification
export async function sendOrganizerVerifiedEmail({
  toEmail,
  fullName,
  brandName,
}) {
  const htmlContent = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#1f2937;">
      <h2 style="color:#059669;">Organizer Account Verified!</h2>
      <p>Hi <strong>${fullName}</strong>,</p>
      <p>Your organizer profile <strong>${brandName}</strong> has been manually verified by our administration team.</p>
      <p>You can now request event payouts at any time from your Organizer Dashboard.</p>
    </div>
  `;

  return sendBrevoEmail({
    toEmail,
    toName: fullName,
    subject: `Verified Organizer Approved: ${brandName}`,
    htmlContent,
  });
}
