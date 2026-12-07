import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/api";
import { formatNaira } from "../../lib/format";

export default function AffiliatesTab({
  token,
  queryClient,
  askConfirm,
  notify,
}) {
  const { data: eventsData } = useQuery({
    queryKey: ["affiliate-events"],
    queryFn: () => apiRequest("/affiliates/events"),
  });

  const { data: dashData } = useQuery({
    queryKey: ["affiliate-dashboard"],
    queryFn: () => apiRequest("/affiliates/dashboard", { token }),
  });

  const generateLinkMutation = useMutation({
    mutationFn: (eventId) =>
      apiRequest("/affiliates/links", {
        method: "POST",
        token,
        body: { eventId },
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["affiliate-dashboard"] });
      notify({ type: "ok", text: `Referral link ready: ${res.shareUrl}` });
    },
    onError: (err) => notify({ type: "err", text: err.message }),
  });

  const affEvents = eventsData?.events || [];
  const links = dashData?.links || [];

  return (
    <div className="space-y-6">
      {dashData && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-surface-200 bg-surface-0 p-4">
            <p className="text-xs text-ink-500">Pending Event Commissions</p>
            <p className="mt-1 text-lg font-extrabold text-ink-800">
              {formatNaira(dashData.balances?.pendingEventKobo)}
            </p>
          </div>
          <div className="rounded-2xl border border-surface-200 bg-surface-0 p-4">
            <p className="text-xs text-ink-500">Withdrawable Balance</p>
            <p className="mt-1 text-lg font-extrabold text-brand-700">
              {formatNaira(dashData.balances?.withdrawableKobo)}
            </p>
          </div>
          <div className="rounded-2xl border border-surface-200 bg-surface-0 p-4">
            <p className="text-xs text-ink-500">Min Affiliate Payout</p>
            <p className="mt-1 text-lg font-extrabold text-ink-800">
              {formatNaira(dashData.minAffiliatePayoutKobo)}
            </p>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-surface-200 bg-surface-0 p-5">
        <h2 className="text-base font-bold text-ink-900">
          Generate Affiliate Referral Links
        </h2>
        <div className="mt-3 space-y-2.5">
          {affEvents.length === 0 ? (
            <p className="text-xs text-ink-500">
              No active affiliate-enabled events right now.
            </p>
          ) : (
            affEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-100 p-3 text-xs"
              >
                <div>
                  <p className="font-bold text-ink-900">{ev.title}</p>
                  <p className="text-ink-500">
                    {ev.city}, {ev.state} • Commission:{" "}
                    <strong className="text-brand-700">
                      {ev.affiliateCommissionPct}%
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    askConfirm({
                      title: "Generate Affiliate Link",
                      message: `Create your unique referral link for "${ev.title}" (${ev.affiliateCommissionPct}% commission)?`,
                      variant: "brand",
                      action: () => generateLinkMutation.mutateAsync(ev.id),
                    })
                  }
                  className="rounded-lg bg-brand-600 px-3 py-1.5 font-semibold text-surface-0 hover:bg-brand-700"
                >
                  Get Link
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {links.length > 0 && (
        <div className="rounded-2xl border border-surface-200 bg-surface-0 p-5">
          <h3 className="text-base font-bold text-ink-900">
            Your Referral Links
          </h3>
          <div className="mt-3 space-y-2">
            {links.map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-50 p-3 text-xs"
              >
                <div>
                  <p className="font-bold text-ink-900">{l.event?.title}</p>
                  <p className="font-mono text-brand-700">{l.shareUrl}</p>
                </div>
                <span className="font-semibold text-ink-700">
                  Clicks: {l.clicksCount}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
