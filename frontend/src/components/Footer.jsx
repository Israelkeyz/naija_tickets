// components/Footer.jsx
// Footer for public/discovery pages (intentionally omitted on dashboard routes).
import { Link } from "react-router-dom";
import { Ticket } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-surface-200 bg-ink-950 text-surface-100">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-surface-0">
              <Ticket className="h-4 w-4" />
            </span>
            <span className="text-lg font-bold text-surface-0">
              Naija<span className="text-brand-400">Tickets</span>
            </span>
          </Link>
          <p className="mt-3 text-sm leading-relaxed text-ink-400">
            Built for concerts, comedy shows, festivals, and live events across
            Lagos, Abuja, Port Harcourt, and every Nigerian state.
          </p>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-surface-0">
            Explore
          </h4>
          <ul className="mt-3 space-y-2 text-sm text-ink-400">
            <li>
              <Link to="/events" className="hover:text-brand-400">
                Browse All Events
              </Link>
            </li>
            <li>
              <Link to="/events?state=Lagos" className="hover:text-brand-400">
                Lagos Shows
              </Link>
            </li>
            <li>
              <Link
                to="/events?state=FCT%20Abuja"
                className="hover:text-brand-400"
              >
                Abuja Events
              </Link>
            </li>
            <li>
              <Link to="/affiliates" className="hover:text-brand-400">
                Affiliate Program
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-surface-0">
            Organizers & Ushers
          </h4>
          <ul className="mt-3 space-y-2 text-sm text-ink-400">
            <li>
              <Link to="/dashboard" className="hover:text-brand-400">
                Create an Event
              </Link>
            </li>
            <li>
              <Link to="/gate" className="hover:text-brand-400">
                Usher Gate Mode (PIN)
              </Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-brand-400">
                Organizer Sign In
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-surface-0">
            Payments & Support
          </h4>
          <p className="mt-3 text-sm text-ink-400">
            Instant NGN checkout via Card, Bank Transfer & USSD with instant
            ticket codes and email delivery.
          </p>
        </div>
      </div>

      <div className="border-t border-ink-800 px-4 py-5 text-center text-xs text-ink-400">
        © {new Date().getFullYear()} NaijaTickets. All rights reserved.
      </div>
    </footer>
  );
}
