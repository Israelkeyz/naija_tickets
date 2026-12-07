// utils/payoutMath.js
// Calculates Nigerian bank transfer fees, stamp duty (>= ₦10,000),
// and cancelled-event refund amounts (accounting for non-refundable gateway fees).

// Paystack outbound transfer fee tiers in Kobo:
// <= ₦5,000 (500,000 kobo)      -> ₦10 (1,000 kobo)
// <= ₦50,000 (5,000,000 kobo)  -> ₦25 (2,500 kobo)
// >  ₦50,000 (5,000,000 kobo)  -> ₦50 (5,000 kobo)
export function calculateTransferFeeKobo(amountKobo) {
  const amt = BigInt(amountKobo);
  if (amt <= 0n) return 0n;
  if (amt <= 500000n) return 1000n;
  if (amt <= 5000000n) return 2500n;
  return 5000n;
}

// Stamp duty in Nigeria: ₦50 (5,000 kobo) on electronic transfers of ₦10,000 (1,000,000 kobo) or more
export function calculateStampDutyKobo(amountKobo) {
  const amt = BigInt(amountKobo);
  return amt >= 1_000_000n ? 5000n : 0n;
}

// Given a requested gross withdrawal in Kobo, returns transferFeeKobo, stampDutyKobo,
// and netDisbursedKobo (what lands in the recipient's bank account).
export function computePayoutDeductions(requestedAmountKobo) {
  const requested = BigInt(requestedAmountKobo);
  const transferFeeKobo = calculateTransferFeeKobo(requested);
  const stampDutyKobo = calculateStampDutyKobo(requested);
  const totalDeductions = transferFeeKobo + stampDutyKobo;
  const netDisbursedKobo =
    requested > totalDeductions ? requested - totalDeductions : 0n;

  return {
    requestedAmountKobo: requested,
    transferFeeKobo,
    stampDutyKobo,
    netDisbursedKobo,
  };
}

// Computes refund amount for a cancelled event order:
// Deducts gateway collection fee from the refunded amount so gateway processing fees
// are covered rather than lost from platform funds.
export function computeCancelledOrderRefund(order) {
  const paidKobo = BigInt(order.totalPaidKobo);
  const gatewayFeeKobo = BigInt(order.gatewayFeeKobo || 0n);
  const feeDeductedKobo = gatewayFeeKobo < paidKobo ? gatewayFeeKobo : 0n;
  const refundedAmountKobo = paidKobo - feeDeductedKobo;

  return {
    originalPaidKobo: paidKobo,
    feeDeductedKobo,
    refundedAmountKobo,
  };
}
