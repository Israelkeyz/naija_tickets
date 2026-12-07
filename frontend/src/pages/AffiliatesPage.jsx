// src/pages/AffiliatesPage.jsx
// Public Promote & Earn Page (/affiliates): explains affiliate program, lists commission-enabled events,
// and lets signed-in users generate & copy ?ref=CODE links.
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  Copy,
  Link2,
  Share2,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { apiRequest } from "../lib/api";
import { formatEventDate, formatNaira } from "../lib/format";
import { useAppStore } from "../store/useAppStore";
import ConfirmModal from "../components/ConfirmModal";

export default function AffiliatesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const user = useAppStore((s) => s.user);
  const accessToken = useAppStore((s) => s.accessToken);
  const isLoggedIn = Boolean(user && accessToken);

  const [copiedCode, setCopiedCode] = useState("");
  const [banner, setBanner] = useState(null);
  const [confirmState, setConfirmState] = useState({
    open: false,
    title: "",
    message: "",
    action: null,
  });

  const { data: eventsData, isLoading: loadingEvents } = useQuery({
    queryKey: ["public-affiliate-events"],
    queryFn: () => apiRequest("/affiliates/events"),
  });

  const { data: dashData } = useQuery({
    queryKey: ["affiliate-dashboard"],
    queryFn: () => apiRequest("/affiliates/dashboard", { token: accessToken }),
    enabled: isLoggedIn,
  });

  const generateLinkMutation = useMutation({
    mutationFn: (eventId) =>
      apiRequest("/affiliates/links", {
        method: "POST",
        token: accessToken,
        body: { eventId },
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["affiliate-dashboard"] });
      setBanner({
        type: "ok",
        text: `Referral link generated: ${res.shareUrl}`,
      });
    },
    onError: (err) => {
      setBanner({
        type: "err",
        text: err.message || "Could not generate referral link.",
      });
    },
  });

  const handleCopyUrl = async (url, id) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(id);
      setTimeout(() => setCopiedCode(""), 2200);
    } catch {
      setBanner({ type: "err", text: "Clipboard copy blocked by browser." });
    }
  };

  const affEvents = eventsData?.events || [];
  const existingLinks = dashData?.links || [];
  const linkByEventId = new Map(existingLinks.map((l) => [l.eventId, l]));

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero Section */}
      <div className="rounded-3xl bg-linear-to-r from-brand-900 via-brand-800 to-ink-900 p-6 text-surface-0 shadow-lg sm:p-10">
        <div className="max-w-3xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-0/15 px-3 py-1 text-xs font-semibold text-brand-100">
            <Sparkles className="h-3.5 w-3.5" />
            Promote & Earn Commissions
          </span>

          <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
            Share Event Links. Earn Instant Commission on Every Ticket Sold.
          </h1>

          <p className="text-xs text-brand-100 sm:text-base">
            Pick any affiliate-enabled event below, copy your personalized{" "}
            <code className="rounded bg-surface-0/15 px-1.5 py-0.5 font-mono text-xs">
              ?ref=CODE
            </code>{" "}
            link, and share it on WhatsApp, X, Instagram, or TikTok. Commissions
            unlock automatically after the event concludes.
          </p>

          {!isLoggedIn ? (
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-surface-0 px-5 py-2.5 text-sm font-bold text-brand-900 hover:bg-brand-50"
              >
                Sign In to Start Earning
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/events"
                className="rounded-xl border border-surface-0/30 px-5 py-2.5 text-sm font-semibold text-surface-0 hover:bg-surface-0/10"
              >
                Browse Events
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs sm:text-sm">
              <div className="rounded-xl bg-surface-0/10 px-4 py-2.5">
                <span className="text-brand-200">Pending Event Escrow: </span>
                <strong className="font-extrabold text-surface-0">
                  {formatNaira(dashData?.balances?.pendingEventKobo ?? 0)}
                </strong>
              </div>
              <div className="rounded-xl bg-surface-0/10 px-4 py-2.5">
                <span className="text-brand-200">Withdrawable Balance: </span>
                <strong className="font-extrabold text-brand-200">
                  {formatNaira(dashData?.balances?.withdrawableKobo ?? 0)}
                </strong>
              </div>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-surface-0 px-4 py-2.5 font-bold text-brand-900 hover:bg-brand-50"
              >
                Open Affiliate Wallet
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* 3-Step How It Works */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-surface-200 bg-surface-0 p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Link2 className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-bold text-ink-900">
            1. Generate Your Link
          </h2>
          <p className="mt-1 text-xs text-ink-600">
            Choose an active campaign below and generate your unique referral
            URL in one click.
          </p>
        </div>

        <div className="rounded-2xl border border-surface-200 bg-surface-0 p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Share2 className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-bold text-ink-900">
            2. Share Anywhere
          </h2>
          <p className="mt-1 text-xs text-ink-600">
            Post on WhatsApp statuses, group chats, Instagram stories, or X.
            Every click and paid order is tracked automatically.
          </p>
        </div>

        <div className="rounded-2xl border border-surface-200 bg-surface-0 p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Wallet className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-bold text-ink-900">
            3. Cash Out to Any Nigerian Bank
          </h2>
          <p className="mt-1 text-xs text-ink-600">
            Commissions move from pending to withdrawable once the event ends
            and can be withdrawn directly from your dashboard.
          </p>
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-semibold sm:text-sm ${
            banner.type === "ok"
              ? "bg-success-100 text-success-700"
              : "bg-danger-100 text-danger-700"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Active Affiliate Campaigns List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-brand-600" />
            <h2 className="text-lg font-extrabold text-ink-900">
              Active Affiliate Campaigns ({affEvents.length})
            </h2>
          </div>
        </div>

        {loadingEvents ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-2xl border border-surface-200 bg-surface-100"
              />
            ))}
          </div>
        ) : affEvents.length === 0 ? (
          <div className="rounded-2xl border border-surface-200 bg-surface-0 p-8 text-center">
            <p className="text-sm font-bold text-ink-900">
              No active affiliate campaigns right now
            </p>
            <p className="mt-1 text-xs text-ink-500">
              Check back soon or browse upcoming events on the Events page.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {affEvents.map((ev) => {
              const userLink = linkByEventId.get(ev.id);
              return (
                <div
                  key={ev.id}
                  className="flex flex-col justify-between rounded-2xl border border-surface-200 bg-surface-0 p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                          {ev.affiliateCommissionPct}% Commission
                        </span>
                        <h3 className="mt-2 text-base font-extrabold text-ink-900">
                          <Link
                            to={`/events/${ev.slug}`}
                            className="hover:text-brand-700"
                          >
                            {ev.title}
                          </Link>
                        </h3>
                      </div>
                    </div>

                    <p className="mt-2 text-xs text-ink-600">
                      {ev.venueName} • {ev.city}, {ev.state}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {formatEventDate(ev.startTime)}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-surface-100 pt-4">
                    {userLink ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-50 px-3 py-2 text-xs">
                          <span className="truncate font-mono font-semibold text-brand-700">
                            {userLink.shareUrl}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyUrl(userLink.shareUrl, userLink.id)
                            }
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1 font-semibold text-surface-0 hover:bg-brand-700"
                          >
                            {copiedCode === userLink.id ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Copy Link
                              </>
                            )}
                          </button>
                        </div>
                        <p className="text-[11px] text-ink-500">
                          Code: <strong>{userLink.referralCode}</strong> • Total
                          Clicks: <strong>{userLink.clicksCount}</strong>
                        </p>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (!isLoggedIn) {
                            navigate("/login");
                            return;
                          }
                          setConfirmState({
                            open: true,
                            title: "Generate Referral Link",
                            message: `Create your affiliate referral link for "${ev.title}" (${ev.affiliateCommissionPct}% commission per ticket)?`,
                            action: () =>
                              generateLinkMutation.mutateAsync(ev.id),
                          });
                        }}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-surface-0 hover:bg-brand-700 sm:text-sm"
                      >
                        <Link2 className="h-4 w-4" />
                        {isLoggedIn
                          ? "Generate Referral Link"
                          : "Sign In to Get Referral Link"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        variant="brand"
        confirmText="Generate Link"
        cancelText="Cancel"
        onConfirm={async () => {
          if (confirmState.action) await confirmState.action();
          setConfirmState((p) => ({ ...p, open: false, action: null }));
        }}
        onCancel={() =>
          setConfirmState((p) => ({ ...p, open: false, action: null }))
        }
      />
    </div>
  );
}
