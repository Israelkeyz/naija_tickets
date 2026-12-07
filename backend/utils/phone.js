// utils/phone.js
// Normalizes Nigerian phone numbers into E.164 format (+234XXXXXXXXXX).
// Handles inputs like "08012345678", "8012345678", "2348012345678", or "+2348012345678".
export function normalizeNigerianPhone(rawPhone) {
  if (!rawPhone) return null;

  // Strip spaces, dashes, and parentheses
  const cleaned = String(rawPhone)
    .replace(/[\s\-()]/g, "")
    .trim();

  if (/^\+234[789][01]\d{8}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^234[789][01]\d{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^0[789][01]\d{8}$/.test(cleaned)) {
    return `+234${cleaned.slice(1)}`;
  }
  if (/^[789][01]\d{8}$/.test(cleaned)) {
    return `+234${cleaned}`;
  }

  return null; // Signals invalid Nigerian phone format
}
