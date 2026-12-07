// src/pages/EventsPage.jsx
// Public Events Discovery Page (/events) with search, state/category filters, and event cards.
import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Calendar, MapPin, Search, Sparkles, Tag, Ticket } from "lucide-react";
import { apiRequest } from "../lib/api";
import { formatEventDate, formatNaira } from "../lib/format";

const CATEGORIES = [
  "ALL",
  "CONCERT",
  "COMEDY",
  "FESTIVAL",
  "NIGHTLIFE",
  "OWAMBE_GALA",
  "TECH",
  "CHURCH_GOSPEL",
];

const NIGERIAN_STATES = [
  "ALL",
  "Lagos",
  "FCT Abuja",
  "Rivers",
  "Oyo",
  "Benue",
  "Enugu",
  "Kaduna",
  "Kano",
  "Delta",
  "Edo",
];

function getLowestTierPriceKobo(tiers = []) {
  if (!Array.isArray(tiers) || tiers.length === 0) return null;
  let min = null;
  for (const t of tiers) {
    const price = BigInt(t.priceKobo ?? 0);
    if (min === null || price < min) min = price;
  }
  return min;
}

export default function EventsPage() {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedState, setSelectedState] = useState("ALL");

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["public-events", search, selectedCategory, selectedState],
    queryFn: () =>
      apiRequest("/events", {
        params: {
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(selectedCategory !== "ALL" ? { category: selectedCategory } : {}),
          ...(selectedState !== "ALL" ? { state: selectedState } : {}),
        },
      }),
  });

  const events = useMemo(() => {
    const raw = Array.isArray(data?.events)
      ? data.events
      : Array.isArray(data)
        ? data
        : [];

    return raw.filter((ev) => {
      const matchesCat =
        selectedCategory === "ALL" || ev.category === selectedCategory;
      const matchesState =
        selectedState === "ALL" ||
        String(ev.state || "").toLowerCase() === selectedState.toLowerCase();
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        String(ev.title || "")
          .toLowerCase()
          .includes(q) ||
        String(ev.city || "")
          .toLowerCase()
          .includes(q) ||
        String(ev.venueName || "")
          .toLowerCase()
          .includes(q);
      return matchesCat && matchesState && matchesQuery;
    });
  }, [data, search, selectedCategory, selectedState]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero Filter Banner */}
      <div className="rounded-3xl bg-linear-to-r from-brand-900 via-brand-800 to-ink-900 p-6 text-surface-0 shadow-lg sm:p-8">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-0/15 px-3 py-1 text-xs font-semibold text-brand-100">
            <Sparkles className="h-3.5 w-3.5" />
            Live Events Across Nigeria
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl">
            Discover Concerts, Comedy, Galas & Festivals
          </h1>
          <p className="mt-2 text-xs text-brand-100 sm:text-sm">
            Instant QR pass delivery, table bookings, and verified local events.
          </p>
        </div>

        {/* Search & State Filter Bar */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="absolute top-3.5 left-3.5 h-4 w-4 text-ink-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search event title, city, or venue..."
              className="w-full rounded-xl border border-surface-200 bg-surface-0 py-2.5 pr-4 pl-10 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by state"
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="rounded-xl border border-surface-200 bg-surface-0 px-3.5 py-2.5 text-sm font-medium text-ink-900"
          >
            {NIGERIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st === "ALL" ? "All States (Nigeria)" : st}
              </option>
            ))}
          </select>
        </div>

        {/* Category Pills */}
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-surface-0 text-brand-900 shadow-xs"
                    : "bg-surface-0/10 text-brand-100 hover:bg-surface-0/20"
                }`}
              >
                {cat.replace("_", " ")}
              </button>
            );
          })}
        </div>
      </div>

      {/* Error State */}
      {isError && (
        <div className="rounded-2xl bg-danger-100 px-4 py-3 text-sm font-medium text-danger-700">
          Could not load events: {error?.message || "Please try again."}
        </div>
      )}

      {/* Events Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            // <div
            //   key={idx}
            //   className="h-80 animate-pulse rounded-2xl border border-surface-500 bg-surface-100"
            // />
            <div
              key={idx}
              className="h-80 animate-shimmer rounded-2xl border border-surface-100
             bg-[length:200%_100%]
             bg-linear-to-r from-brand-50 via-white to-brand-50"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-surface-200 bg-surface-0 p-10 text-center">
          <Ticket className="mx-auto h-9 w-9 text-brand-600" />
          <p className="mt-3 text-base font-bold text-ink-900">
            No matching events found
          </p>
          <p className="mt-1 text-xs text-ink-500">
            Try clearing your search filter or switching to All States.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setSelectedCategory("ALL");
              setSelectedState("ALL");
            }}
            className="mt-4 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-surface-0 hover:bg-brand-700"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => {
            const minPriceKobo = getLowestTierPriceKobo(ev.ticketTiers);
            return (
              <Link
                key={ev.id}
                to={`/events/${ev.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-surface-200 bg-surface-0 shadow-xs transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
              >
                <div className="relative h-48 w-full overflow-hidden bg-ink-900">
                  {ev.bannerUrl ? (
                    <img
                      src={ev.bannerUrl}
                      alt={ev.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-linear-to-br from-brand-700 to-ink-900 p-4 text-center text-surface-0">
                      <Ticket className="h-8 w-8 text-brand-200" />
                      <span className="mt-2 line-clamp-2 text-sm font-bold">
                        {ev.title}
                      </span>
                    </div>
                  )}

                  <span className="absolute top-3 left-3 rounded-full bg-ink-950/75 px-3 py-1 text-[11px] font-bold tracking-wide text-surface-0 backdrop-blur-xs">
                    {ev.category}
                  </span>

                  {ev.affiliateEnabled && (
                    <span className="absolute top-3 right-3 rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-surface-0">
                      Earn {ev.affiliateCommissionPct}%
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h2 className="line-clamp-2 text-base font-extrabold text-ink-900 group-hover:text-brand-700">
                      {ev.title}
                    </h2>

                    <div className="mt-3 space-y-1.5 text-xs text-ink-600">
                      <p className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                        <span>{formatEventDate(ev.startTime)}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                        <span className="truncate">
                          {ev.venueName} • {ev.city}, {ev.state}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-surface-100 pt-3.5">
                    <div className="flex items-center gap-1 text-xs text-ink-500">
                      <Tag className="h-3.5 w-3.5 text-brand-600" />
                      <span>
                        {minPriceKobo === null
                          ? "View Tiers"
                          : minPriceKobo === 0n
                            ? "Free Entry"
                            : `From ${formatNaira(minPriceKobo)}`}
                      </span>
                    </div>

                    <span className="rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 transition group-hover:bg-brand-600 group-hover:text-surface-0">
                      Get Tickets
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
