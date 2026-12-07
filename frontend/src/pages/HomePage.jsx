// pages/HomePage.jsx
// Landing page with Nigerian city quick-filters and upcoming published events.
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  MicVocalIcon,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { apiRequest } from "../lib/api";
import EventCard from "../components/EventCard";
import heroBg from "../assets/hero.jpg";

const FEATURED_CITIES = [
  { label: "Lagos", state: "Lagos" },
  { label: "Abuja", state: "FCT Abuja" },
  { label: "Port Harcourt", state: "Rivers" },
  { label: "Makurdi", state: "Benue" },
  { label: "Ibadan", state: "Oyo" },
];

export default function HomePage() {
  const { data, isLoading } = useQuery({
    queryKey: ["home-events"],
    queryFn: () => apiRequest("/events"),
  });

  const events = data?.events || [];

  return (
    <div>
      {/* Hero Section */}
      {/* <section className="bg-linear-to-br from-brand-950/90 via-brand-900/90 to-ink-950/90 px-4 py-14 text-surface-0 sm:px-6 sm:py-20 lg:px-8"> */}
      <section className="relative overflow-hidden px-4 py-14 text-surface-0 sm:px-6 sm:py-20 lg:px-8">
        {/* Background Image */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: `url(${heroBg})`, // ← change this URL
          }}
        />
        {/* Gradient Overlay  */}
        <div className="absolute inset-0 bg-gradient-to-br from-brand-950/100 via-brand-900/80 to-ink-950/100" />

        <div className="relative mx-auto max-w-4xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-800/80 px-3.5 py-1 text-xs font-semibold text-brand-200 ring-1 ring-brand-600/50">
            <MicVocalIcon className="h-3.5 w-3.5 text-accent-500" />
            Concerts • Comedy • Festivals Across Nigeria
          </span>

          <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Book Tickets for Naija’s Biggest Shows in Seconds
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm text-brand-100/90 sm:text-base">
            From Early Bird passes to VIP Tables for 5 and 10 - buy as a guest
            or member, get instant ticket codes, and sail through venue gates.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/events"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-500 px-6 py-3 text-sm font-semibold text-ink-950 transition hover:bg-brand-400"
            >
              Explore Events
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/affiliates"
              className="inline-flex items-center gap-2 rounded-xl border border-brand-600 bg-brand-900/50 px-6 py-3 text-sm font-semibold text-surface-0 transition hover:bg-brand-800"
            >
              Earn as an Affiliate
            </Link>
          </div>

          {/* City Quick Links */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            {FEATURED_CITIES.map((c) => (
              <Link
                key={c.label}
                to={`/events?state=${encodeURIComponent(c.state)}`}
                className="rounded-full bg-surface-0/10 px-3.5 py-1.5 text-xs font-medium text-surface-100 transition hover:bg-surface-0/20"
              >
                {c.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Upcoming Events Grid */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-ink-900 sm:text-2xl">
              Upcoming Shows & Events
            </h2>
            <p className="text-sm text-ink-500">
              Freshly listed events ready for booking
            </p>
          </div>
          <Link
            to="/events"
            className="text-sm font-semibold text-brand-700 hover:text-brand-800"
          >
            View all →
          </Link>
        </div>

        {isLoading ? (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-2xl border border-surface-200 bg-surface-100"
              />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-surface-200 bg-surface-0 p-10 text-center">
            <p className="text-base font-semibold text-ink-800">
              No published events yet
            </p>
            <p className="mt-1 text-sm text-ink-500">
              Sign in to create your first event and ticket tiers from your
              dashboard.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.slice(0, 6).map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </section>

      {/* Value Props Strip */}
      <section className="border-t border-surface-200 bg-surface-0 px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl bg-brand-50 p-6">
            <Smartphone className="h-6 w-6 text-brand-700" />
            <h3 className="mt-3 font-bold text-ink-900">
              Guest Checkout & Instant Codes
            </h3>
            <p className="mt-1 text-sm text-ink-600">
              Buy tickets without creating an account. Receive unique ticket
              codes and email passes immediately after payment.
            </p>
          </div>
          <div className="rounded-2xl bg-accent-50 p-6">
            <ShieldCheck className="h-6 w-6 text-accent-700" />
            <h3 className="mt-3 font-bold text-ink-900">
              Tables & Group Admissions
            </h3>
            <p className="mt-1 text-sm text-ink-600">
              Book single passes, couples tickets, or VIP tables for 5 and 10
              with flexible gate check-in.
            </p>
          </div>
          <div className="rounded-2xl bg-surface-100 p-6">
            <Sparkles className="h-6 w-6 text-brand-700" />
            <h3 className="mt-3 font-bold text-ink-900">
              Built-In Affiliate Links
            </h3>
            <p className="mt-1 text-sm text-ink-600">
              Share referral links on WhatsApp, X, or Instagram and earn
              commissions on every confirmed ticket sale.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
