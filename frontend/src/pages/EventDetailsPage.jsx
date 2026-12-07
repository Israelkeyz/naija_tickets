// pages/EventDetailsPage.jsx
// Event detail page with multi-tier ticket selection (singles, tables, free passes) and checkout.

// [update - phase 7]
// pages/EventDetailsPage.jsx
// Captures ?ref=CODE from URL, persists per event slug in sessionStorage,
// and passes resolved affiliateCode to CheckoutModal.
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Calendar, MapPin, Minus, Plus, Share2, Ticket } from "lucide-react";
import { apiRequest } from "../lib/api";
import { formatEventDate, formatNaira } from "../lib/format";
import { useAppStore } from "../store/useAppStore";
import CheckoutModal from "../components/CheckoutModal";

export function getEventAffiliateRef(slug, storeRef) {
  if (typeof window === "undefined") return storeRef || "";
  const key = slug ? `naija_tickets_ref_${slug.toLowerCase()}` : "";
  const stored = key ? sessionStorage.getItem(key) : "";
  return (stored || storeRef || "").trim().toUpperCase();
}

export default function EventDetailsPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const [quantities, setQuantities] = useState({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const storeAffiliateRef = useAppStore((s) => s.affiliateRef);
  const setStoreAffiliateRef = useAppStore((s) => s.setAffiliateRef);

  const urlRef = (searchParams.get("ref") || "").trim().toUpperCase();

  useEffect(() => {
    if (!slug || !urlRef) return;
    try {
      sessionStorage.setItem(`naija_tickets_ref_${slug.toLowerCase()}`, urlRef);
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
    if (typeof setStoreAffiliateRef === "function") {
      setStoreAffiliateRef(urlRef);
    }
  }, [slug, urlRef, setStoreAffiliateRef]);

  const activeAffiliateRef =
    urlRef || getEventAffiliateRef(slug, storeAffiliateRef);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["event-detail", slug],
    queryFn: () => apiRequest(`/events/${encodeURIComponent(slug)}`),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-2xl bg-surface-200" />
      </div>
    );
  }

  if (isError || !data?.event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-ink-900">Event not found</h2>
        <p className="mt-2 text-sm text-ink-500">
          This event may have ended, been removed, or is not yet published.
        </p>
      </div>
    );
  }

  const event = data.event;
  const tiers = event.ticketTiers || [];

  const updateQty = (tier, delta) => {
    const current = quantities[tier.id] || 0;
    const maxAllowed = Math.min(
      tier.availableQuantity ?? tier.totalQuantity,
      tier.maxPerOrder || 10,
    );
    const next = Math.max(0, Math.min(maxAllowed, current + delta));
    setQuantities((prev) => ({ ...prev, [tier.id]: next }));
  };

  const selectedItems = tiers
    .filter((t) => (quantities[t.id] || 0) > 0)
    .map((t) => ({ tier: t, quantity: quantities[t.id] }));

  const totalKobo = selectedItems.reduce(
    (sum, item) => sum + BigInt(item.tier.priceKobo) * BigInt(item.quantity),
    0n,
  );

  const handleShare = async () => {
    const shareUrl = activeAffiliateRef
      ? `${window.location.origin}/events/${event.slug}?ref=${activeAffiliateRef}`
      : window.location.href;
    await navigator.clipboard?.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Event Banner & Info */}
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-surface-200 bg-surface-0">
            {event.bannerUrl && (
              <img
                src={event.bannerUrl}
                alt={event.title}
                className="max-h-112 w-full object-cover"
              />
            )}

            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-800">
                  {event.category}
                </span>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-surface-200 px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-surface-100"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  {copiedLink ? "Link Copied!" : "Share Event"}
                </button>
              </div>

              <h1 className="mt-4 text-2xl font-extrabold text-ink-900 sm:text-3xl">
                {event.title}
              </h1>

              <p className="mt-2 text-sm text-ink-600">
                Organized by{" "}
                <strong className="text-ink-900">
                  {event.organizer?.brandName || "Event Organizer"}
                </strong>
                {event.organizer?.isVerified && (
                  <span className="ml-2 rounded-full bg-success-100 px-2 py-0.5 text-[11px] font-semibold text-success-700">
                    Verified
                  </span>
                )}
              </p>

              <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl bg-surface-50 p-4 text-sm text-ink-700 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  <div>
                    <p className="text-xs font-semibold text-ink-500">
                      Date & Time
                    </p>
                    <p className="font-medium">
                      {formatEventDate(event.startTime)}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  <div>
                    <p className="text-xs font-semibold text-ink-500">Venue</p>
                    <p className="font-medium">{event.venueName}</p>
                    <p className="text-xs text-ink-500">
                      {event.venueAddress}, {event.city}, {event.state}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <h2 className="text-base font-bold text-ink-900">
                  About This Event
                </h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-600">
                  {event.description}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Ticket Tiers & Checkout Summary */}
        <div className="lg:col-span-5">
          <div className="sticky top-20 rounded-2xl border border-surface-200 bg-surface-0 p-5 shadow-xs sm:p-6">
            <div className="flex items-center gap-2">
              <Ticket className="h-5 w-5 text-brand-600" />
              <h2 className="text-lg font-bold text-ink-900">
                Select Ticket Tiers
              </h2>
            </div>

            {activeAffiliateRef && (
              <p className="mt-2 rounded-lg bg-accent-50 px-3 py-1.5 text-xs font-medium text-accent-800">
                Affiliate code{" "}
                <span className="font-mono font-bold">
                  {activeAffiliateRef}
                </span>{" "}
                active
              </p>
            )}

            <div className="mt-4 space-y-3">
              {tiers.map((tier) => {
                const qty = quantities[tier.id] || 0;
                const remaining = tier.availableQuantity ?? tier.totalQuantity;
                const soldOut = remaining <= 0;

                return (
                  <div
                    key={tier.id}
                    className="rounded-xl border border-surface-200 p-4 transition hover:border-brand-300"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-ink-900">{tier.name}</p>
                        <p className="text-xs text-ink-500">
                          Admits {tier.admitsCount}{" "}
                          {tier.admitsCount === 1 ? "guest" : "guests"} •{" "}
                          {soldOut ? (
                            <span className="font-semibold text-danger-600">
                              Sold Out
                            </span>
                          ) : (
                            <span>{remaining} left</span>
                          )}
                        </p>
                      </div>
                      <p className="text-base font-extrabold text-brand-700">
                        {BigInt(tier.priceKobo) === 0n
                          ? "Free"
                          : formatNaira(tier.priceKobo)}
                      </p>
                    </div>

                    {tier.description && (
                      <p className="mt-1.5 text-xs text-ink-600">
                        {tier.description}
                      </p>
                    )}

                    {!soldOut && (
                      <div className="mt-3 flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => updateQty(tier, -1)}
                          disabled={qty === 0}
                          aria-label={`Decrease ${tier.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-surface-300 text-ink-700 hover:bg-surface-100 disabled:opacity-40"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-6 text-center text-sm font-bold text-ink-900">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(tier, 1)}
                          aria-label={`Increase ${tier.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-surface-0 hover:bg-brand-700"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 border-t border-surface-200 pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-ink-600">Selected Total</span>
                <span className="text-lg font-extrabold text-ink-900">
                  {totalKobo === 0n && selectedItems.length > 0
                    ? "Free"
                    : formatNaira(totalKobo)}
                </span>
              </div>

              <button
                type="button"
                disabled={selectedItems.length === 0}
                onClick={() => setCheckoutOpen(true)}
                className="mt-4 w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-surface-0 transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-surface-300"
              >
                {selectedItems.length === 0
                  ? "Select a Ticket to Continue"
                  : `Checkout (${selectedItems.reduce((s, i) => s + i.quantity, 0)} item(s))`}
              </button>
            </div>
          </div>
        </div>
      </div>

      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        event={event}
        selectedItems={selectedItems}
        affiliateCode={activeAffiliateRef}
      />
    </div>
  );
}
