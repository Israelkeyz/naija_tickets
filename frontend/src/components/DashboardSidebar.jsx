// src/components/DashboardSidebar.jsx
// Renders scrollable top tabs on mobile/tablet and a fixed, square-edged dark sidebar on desktop.
import { LogOut } from "lucide-react";
import { getUserInitials } from "../lib/format";

const environment = import.meta.env.VITE_ENVIRONMENT;

export default function DashboardSidebar({
  user,
  tabs,
  activeTab,
  onSelectTab,
  onRequestLogout,
}) {
  return (
    <>
      {/* Mobile & Tablet Top Scrollable Tab Bar (< lg) */}
      <div className="flex gap-2 overflow-x-auto border-b border-surface-200 bg-surface-0 px-4 py-2.5 lg:hidden">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition ${
                active
                  ? "bg-brand-600 text-surface-0"
                  : "text-ink-700 hover:bg-surface-100"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Desktop Fixed Sidebar (lg+): full height below 64px navbar, no radius, flush left, softer dark shade */}
      <aside className="hidden lg:fixed lg:top-16 lg:bottom-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:justify-between lg:overflow-y-auto lg:rounded-none lg:border-r lg:border-ink-800 lg:bg-ink-900 lg:p-4 lg:text-surface-100">
        <div>
          <div className="flex items-center gap-3 border-b border-ink-800 pb-4">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-brand-500/70"
              />
            ) : (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-surface-0">
                {getUserInitials(user.fullName)}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-surface-0">
                {user.fullName}
              </p>
              <p className="truncate text-xs text-ink-400">{user.email}</p>
            </div>
          </div>

          {/* User Roles */}

          {environment === "development" && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(user.roles || []).map((r) => (
                <span
                  key={r}
                  className="rounded-md bg-brand-950 px-2 py-0.5 text-[10px] font-bold tracking-wide text-brand-300 ring-1 ring-brand-700/50"
                >
                  {r}
                </span>
              ))}
            </div>
          )}

          <nav className="mt-5 space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                    active
                      ? "bg-brand-600 font-semibold text-surface-0"
                      : "text-ink-400 hover:bg-ink-800 hover:text-surface-0"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 border-t border-ink-800 pt-4">
          <button
            type="button"
            onClick={onRequestLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink-800 bg-ink-950/60 px-3 py-2 text-xs font-semibold text-ink-400 transition hover:border-danger-600/50 hover:text-danger-600"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}
