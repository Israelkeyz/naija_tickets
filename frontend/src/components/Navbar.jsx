// components/Navbar.jsx
// Responsive navigation bar: Home, Events, Affiliates, Gate, and Sign In / User Avatar -> /dashboard.
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Menu, Ticket, X } from "lucide-react";
import { useAppStore } from "../store/useAppStore";
import { getUserInitials } from "../lib/format";

import navIcon from "../../public/naijaTicketsIcon.png";

const NAV_LINKS = [
  { label: "Home", to: "/" },
  { label: "Events", to: "/events" },
  { label: "Affiliates", to: "/affiliates" },
  { label: "Gate Mode", to: "/gate" },
];

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const user = useAppStore((s) => s.user);
  const navigate = useNavigate();

  const handleAvatarClick = () => {
    setMobileMenuOpen(false);
    navigate("/dashboard");
  };

  return (
    <header className="relative sticky top-0 z-40 border-b border-surface-200 bg-surface-0/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5">
          {/* <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-surface-0 shadow-xs"> */}
          <span>
            {/* <Ticket className="h-6 w-6 text-brand-600" /> */}
            <img src={navIcon} className="h-7 w-7 object-contain" />
          </span>
          <span className="text-lg font-bold tracking-tight text-ink-900">
            Naija<span className="text-brand-600">Tickets</span>
          </span>
        </Link>

        {/* Desktop & Tablet Navigation Links */}
        <nav className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `text-sm font-medium transition ${
                  isActive
                    ? "text-brand-700 font-semibold"
                    : "text-ink-600 hover:text-brand-600"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right Side: Sign In button OR Signed-In User Avatar linking to Dashboard */}
        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <button
              type="button"
              onClick={handleAvatarClick}
              title={`Open ${user.fullName}'s Dashboard`}
              className="group flex items-center gap-2.5 rounded-full border border-surface-200 bg-surface-50 py-1 pr-3 pl-1 transition hover:border-brand-400 hover:bg-brand-50"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="h-8 w-8 rounded-full object-cover ring-2 ring-brand-500/30"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-surface-0">
                  {getUserInitials(user.fullName)}
                </span>
              )}
              <span className="max-w-32 truncate text-sm font-medium text-ink-800 group-hover:text-brand-800">
                Dashboard
              </span>
            </button>
          ) : (
            <Link
              to="/login"
              className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-surface-0 transition hover:bg-brand-700"
            >
              Sign In
            </Link>
          )}
        </div>

        {/* Mobile Controls (Avatar or Sign In + Hamburger Menu) */}
        <div className="flex items-center gap-2.5 md:hidden">
          {user ? (
            <button
              type="button"
              onClick={handleAvatarClick}
              aria-label="Open User Dashboard"
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-brand-600 text-xs font-bold text-surface-0 ring-2 ring-brand-200"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                getUserInitials(user.fullName)
              )}
            </button>
          ) : (
            <Link
              to="/login"
              className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-surface-0 hover:bg-brand-700"
            >
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle Menu"
            className="rounded-lg border border-surface-200 p-2 text-ink-700 hover:bg-surface-100"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="absolute inset-x-0 top-full z-50 border-t border-surface-200 bg-surface-0 px-4 py-4 shadow-lg md:hidden">
          <div className="flex flex-col space-y-3">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? "bg-brand-50 text-brand-700 font-semibold"
                      : "text-ink-700 hover:bg-surface-100"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            {user ? (
              <button
                type="button"
                onClick={handleAvatarClick}
                className="mt-1 flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-surface-0 hover:bg-brand-700"
              >
                Open My Dashboard ({user.fullName})
              </button>
            ) : (
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl border border-brand-600 px-4 py-2 text-center text-sm font-semibold text-brand-700 hover:bg-brand-50"
              >
                Create Free Account
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
