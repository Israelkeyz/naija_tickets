// components/CheckoutModal.jsx
// Supports both non-registered guests and signed-in users buying multiple ticket tiers.

// [update - phase 7]
// components/CheckoutModal.jsx
// Sends resolved affiliateCode in POST /api/v1/orders/checkout for both guest and signed-in buyers.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { X } from "lucide-react";
import { apiRequest } from "../lib/api";
import { formatNaira } from "../lib/format";
import { useAppStore } from "../store/useAppStore";
import { getEventAffiliateRef } from "../pages/EventDetailsPage";

export default function CheckoutModal({
  open,
  onClose,
  event,
  selectedItems,
  affiliateCode: propAffiliateCode = "",
}) {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const accessToken = useAppStore((s) => s.accessToken);
  const storeAffiliateRef = useAppStore((s) => s.affiliateRef);
  const clearCart = useAppStore((s) => s.clearCart);

  const [buyerName, setBuyerName] = useState(user?.fullName || "");
  const [buyerEmail, setBuyerEmail] = useState(user?.email || "");
  const [buyerPhone, setBuyerPhone] = useState(user?.phone || "");
  const [errorMsg, setErrorMsg] = useState("");

  const resolvedAffiliateCode = (
    propAffiliateCode ||
    getEventAffiliateRef(event?.slug, storeAffiliateRef) ||
    ""
  )
    .trim()
    .toUpperCase();

  // Hook MUST stay above any early `return`
  const checkoutMutation = useMutation({
    mutationFn: () =>
      apiRequest("/orders/checkout", {
        method: "POST",
        token: accessToken, // Optional: null/undefined allows guest checkout
        body: {
          eventId: event.id,
          buyerName,
          buyerEmail,
          buyerPhone,
          ...(resolvedAffiliateCode
            ? { affiliateCode: resolvedAffiliateCode }
            : {}),
          items: selectedItems.map(({ tier, quantity }) => ({
            ticketTierId: tier.id,
            quantity,
          })),
        },
      }),
    onSuccess: (data) => {
      clearCart();
      if (data.order?.status === "PAID") {
        navigate(
          `/orders/${data.order.orderRef}/verify?email=${encodeURIComponent(buyerEmail)}`,
        );
        return;
      }
      if (data.paystack?.authorization_url) {
        window.location.href = data.paystack.authorization_url;
        return;
      }
      navigate(
        `/orders/${data.order.orderRef}/verify?email=${encodeURIComponent(buyerEmail)}`,
      );
    },
    onError: (err) => {
      setErrorMsg(err.message || "Could not complete checkout");
    },
  });

  if (!open) return null;

  const subtotalKobo = selectedItems.reduce(
    (sum, { tier, quantity }) =>
      sum + BigInt(tier.priceKobo) * BigInt(quantity),
    0n,
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    checkoutMutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/60 sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl border border-surface-200 bg-surface-0 p-5 shadow-2xl sm:max-w-lg sm:rounded-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-surface-100 pb-3">
          <div>
            <h3 className="text-lg font-bold text-ink-900">Ticket Checkout</h3>
            <p className="text-xs text-ink-500">
              {user
                ? `Signed in as ${user.email}`
                : "Guest Checkout — no account required"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-500 hover:bg-surface-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Order Summary */}
        <div className="mt-4 rounded-xl bg-surface-50 p-3.5">
          <p className="text-sm font-semibold text-ink-900">{event.title}</p>
          {resolvedAffiliateCode && (
            <p className="mt-1 text-xs font-medium text-accent-800">
              Referral Code Applied:{" "}
              <span className="font-mono font-bold">
                {resolvedAffiliateCode}
              </span>
            </p>
          )}
          <div className="mt-2 space-y-1.5">
            {selectedItems.map(({ tier, quantity }) => (
              <div
                key={tier.id}
                className="flex justify-between text-xs text-ink-700 sm:text-sm"
              >
                <span>
                  {quantity} × {tier.name}{" "}
                  <span className="text-ink-400">
                    ({quantity * (tier.admitsCount || 1)} guest entry)
                  </span>
                </span>
                <span className="font-semibold">
                  {formatNaira(BigInt(tier.priceKobo) * BigInt(quantity))}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-surface-200 pt-2.5 text-sm font-bold text-ink-900">
            <span>Total</span>
            <span className="text-brand-700">{formatNaira(subtotalKobo)}</span>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-xl bg-danger-50 px-3.5 py-2.5 text-xs font-medium text-danger-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-ink-700">
              Full Name
            </label>
            <input
              type="text"
              required
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="e.g. Chinedu Okafor"
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm text-ink-900 focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700">
              Email Address (Tickets sent here)
            </label>
            <input
              type="email"
              required
              value={buyerEmail}
              onChange={(e) => setBuyerEmail(e.target.value)}
              placeholder="chinedu@example.com"
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm text-ink-900 focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700">
              Nigerian Phone Number
            </label>
            <input
              type="tel"
              required
              value={buyerPhone}
              onChange={(e) => setBuyerPhone(e.target.value)}
              placeholder="08031234567"
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm text-ink-900 focus:border-brand-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={checkoutMutation.isPending}
            className="mt-2 w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-surface-0 transition hover:bg-brand-700 disabled:opacity-50"
          >
            {checkoutMutation.isPending
              ? "Reserving Tickets..."
              : subtotalKobo === 0n
                ? "Claim Free RSVP Tickets"
                : `Proceed to Paystack (${formatNaira(subtotalKobo)})`}
          </button>
        </form>
      </div>
    </div>
  );
}
