// components/EventCard.jsx
// Responsive event card showing flyer, Nigerian city/state, date, and lowest tier price.
import { Link } from "react-router-dom";
import { Calendar, MapPin, Users } from "lucide-react";
import { formatEventDate, formatNaira } from "../lib/format";

export default function EventCard({ event }) {
  const tiers = event.ticketTiers || [];
  const lowestPriceKobo =
    tiers.length > 0
      ? tiers.reduce(
          (min, t) =>
            BigInt(t.priceKobo) < BigInt(min)
              ? BigInt(t.priceKobo)
              : BigInt(min),
          BigInt(tiers[0].priceKobo),
        )
      : 0n;

  return (
    <Link
      to={`/events/${event.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-surface-200 bg-surface-0 shadow-xs transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
    >
      <div className="relative aspect-16/10 w-full overflow-hidden bg-surface-100">
        {event.bannerUrl ? (
          <img
            src={event.bannerUrl}
            alt={event.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-brand-700 to-brand-950 p-4 text-center text-sm font-semibold text-surface-0">
            {event.title}
          </div>
        )}

        <span className="absolute top-3 left-3 rounded-full bg-surface-0/95 px-3 py-1 text-xs font-semibold text-brand-800 shadow-xs">
          {event.category}
        </span>

        {event.affiliateEnabled && event.affiliateCommissionPct > 0 && (
          <span className="absolute top-3 right-3 rounded-full bg-accent-400 px-2.5 py-1 text-xs font-bold text-ink-950 shadow-xs">
            {event.affiliateCommissionPct}% Affiliate
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <h3 className="line-clamp-1 text-base font-bold text-ink-900 group-hover:text-brand-700 sm:text-lg">
            {event.title}
          </h3>

          <div className="mt-2.5 space-y-1.5 text-xs text-ink-600 sm:text-sm">
            <p className="flex items-center gap-1.5">
              <MapPin className="h-4 w-4 shrink-0 text-brand-600" />
              <span className="truncate">
                {event.venueName} • {event.city}, {event.state}
              </span>
            </p>
            <p className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 shrink-0 text-brand-600" />
              <span>{formatEventDate(event.startTime)}</span>
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-surface-100 pt-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-ink-500">
              From
            </p>
            <p className="text-base font-bold text-brand-700">
              {lowestPriceKobo === 0n
                ? "Free RSVP"
                : formatNaira(lowestPriceKobo)}
            </p>
          </div>

          <span className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-800">
            <Users className="h-3.5 w-3.5" />
            {tiers.length} {tiers.length === 1 ? "Tier" : "Tiers"}
          </span>
        </div>
      </div>
    </Link>
  );
}
