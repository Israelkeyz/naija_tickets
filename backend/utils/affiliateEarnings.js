// utils/affiliateEarning.js (or inside your order/payment controller)
// Idempotently creates an AffiliateEarning row once an order is PAID.
// export async function recordAffiliateEarningForPaidOrder(tx, order) {
//   if (
//     !order ||
//     order.status !== "PAID" ||
//     !order.affiliateUserId ||
//     !order.affiliateCode ||
//     BigInt(order.affiliateFeeKobo || 0n) <= 0n
//   ) {
//     return null;
//   }

//   // Upsert by unique orderId so webhook + verify redirect never duplicate earnings
//   return tx.affiliateEarning.upsert({
//     where: { orderId: order.id },
//     update: {},
//     create: {
//       affiliateId: order.affiliateUserId,
//       eventId: order.eventId,
//       orderId: order.id,
//       referralCode: order.affiliateCode,
//       commissionPct: Number(
//         (
//           (Number(order.affiliateFeeKobo) /
//             Math.max(1, Number(order.ticketSubtotalKobo))) *
//           100
//         ).toFixed(2),
//       ),
//       amountKobo: BigInt(order.affiliateFeeKobo),
//       status: "PENDING_EVENT", // Unlocks to AVAILABLE after event ends
//     },
//   });
// }

// 2. Shared helper for creating the affiliate_earnings row when an order is PAID:
export async function recordAffiliateEarningForPaidOrder(
  tx,
  order,
  commissionPct = 0,
) {
  if (
    !order ||
    order.status !== "PAID" ||
    !order.affiliateUserId ||
    !order.affiliateCode ||
    BigInt(order.affiliateFeeKobo ?? 0n) <= 0n
  ) {
    return null;
  }

  const computedPct =
    commissionPct > 0
      ? Number(commissionPct)
      : Number(
          (
            (Number(order.affiliateFeeKobo) /
              Math.max(1, Number(order.ticketSubtotalKobo))) *
            100
          ).toFixed(2),
        );

  return tx.affiliateEarning.upsert({
    where: { orderId: order.id },
    update: {
      affiliateId: order.affiliateUserId,
      eventId: order.eventId,
      referralCode: order.affiliateCode,
      commissionPct: computedPct,
      amountKobo: BigInt(order.affiliateFeeKobo),
    },
    create: {
      affiliateId: order.affiliateUserId,
      eventId: order.eventId,
      orderId: order.id,
      referralCode: order.affiliateCode,
      commissionPct: computedPct,
      amountKobo: BigInt(order.affiliateFeeKobo),
      status: "PENDING_EVENT",
    },
  });
}
