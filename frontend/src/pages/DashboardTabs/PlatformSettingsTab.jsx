import { useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { useMutation, useQuery } from "@tanstack/react-query";

export default function PlatformSettingsTab({
  token,
  queryClient,
  askConfirm,
  notify,
}) {
  const { data: overviewData, isLoading } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => apiRequest("/admin/overview", { token }),
  });

  const [form, setForm] = useState({
    platformFeePercent: "5",
    minOrganizerPayoutNaira: "5000",
    minAffiliatePayoutNaira: "2000",
    escrowHoldHours: "24",
    cancellationRefundFeePercent: "0",
    paystackTransferFeeNaira: "25",
    stampDutyThresholdNaira: "10000",
    stampDutyNaira: "50",
    verifiedPreEventCapPct: "70",
  });

  useEffect(() => {
    const s = overviewData?.settings;
    if (!s) return;
    setForm({
      platformFeePercent: String(s.platformFeePercent ?? 5),
      minOrganizerPayoutNaira: String(
        Number(BigInt(s.minOrganizerPayoutKobo ?? 500000n)) / 100,
      ),
      minAffiliatePayoutNaira: String(
        Number(BigInt(s.minAffiliatePayoutKobo ?? 200000n)) / 100,
      ),
      escrowHoldHours: String(s.escrowHoldHours ?? 24),
      cancellationRefundFeePercent: String(s.cancellationRefundFeePercent ?? 0),
      paystackTransferFeeNaira: String(
        Number(BigInt(s.paystackTransferFeeKobo ?? 2500n)) / 100,
      ),
      stampDutyThresholdNaira: String(
        Number(BigInt(s.stampDutyThresholdKobo ?? 1000000n)) / 100,
      ),
      stampDutyNaira: String(Number(BigInt(s.stampDutyKobo ?? 5000n)) / 100),
      verifiedPreEventCapPct: String(Number(s.verifiedPreEventCapPct ?? 70)),
    });
  }, [overviewData]);

  const saveSettingsMutation = useMutation({
    mutationFn: () =>
      apiRequest("/admin/settings", {
        method: "PATCH",
        token,
        body: {
          platformFeePercent: Number(form.platformFeePercent),
          minOrganizerPayoutKobo: String(
            Math.round(Number(form.minOrganizerPayoutNaira) * 100),
          ),
          minAffiliatePayoutKobo: String(
            Math.round(Number(form.minAffiliatePayoutNaira) * 100),
          ),
          escrowHoldHours: Number(form.escrowHoldHours),
          cancellationRefundFeePercent: Number(
            form.cancellationRefundFeePercent,
          ),
          paystackTransferFeeKobo: String(
            Math.round(Number(form.paystackTransferFeeNaira) * 100),
          ),
          verifiedPreEventCapPct: String(form.verifiedPreEventCapPct),
          //   stampDutyThresholdKobo: String(
          //     Math.round(Number(form.stampDutyThresholdNaira) * 100),
          //   ),
          //   stampDutyKobo: String(Math.round(Number(form.stampDutyNaira) * 100)),
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      notify({ type: "ok", text: "All platform_settings values saved." });
    },
    onError: (err) => notify({ type: "err", text: err.message }),
  });

  if (isLoading) {
    return <div className="h-56 animate-pulse rounded-2xl bg-surface-200" />;
  }

  const updateField = (key) => (e) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        askConfirm({
          title: "Save Platform Settings",
          message:
            "Apply these updates to platform_settings across commissions, escrow holds, refunds, and payout rules?",
          variant: "brand",
          action: () => saveSettingsMutation.mutateAsync(),
        });
      }}
      className="max-w-3xl space-y-6 rounded-2xl border border-surface-200 bg-surface-0 p-6"
    >
      <div>
        <h2 className="text-lg font-bold text-ink-900">Platform Settings</h2>
        <p className="text-xs text-ink-500">
          Configure all platform_settings parameters (Naira amounts are
          converted to kobo on save).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-ink-700">
            Platform Commission (%)
          </label>
          <input
            type="number"
            step="0.1"
            min="0"
            max="50"
            required
            value={form.platformFeePercent}
            onChange={updateField("platformFeePercent")}
            className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-700">
            Escrow Hold After Event (Hours)
          </label>
          <input
            type="number"
            min="0"
            max="720"
            required
            value={form.escrowHoldHours}
            onChange={updateField("escrowHoldHours")}
            className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-700">
            Min Organizer Payout (₦)
          </label>
          <input
            type="number"
            min="0"
            required
            value={form.minOrganizerPayoutNaira}
            onChange={updateField("minOrganizerPayoutNaira")}
            className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-700">
            Min Affiliate Payout (₦)
          </label>
          <input
            type="number"
            min="0"
            required
            value={form.minAffiliatePayoutNaira}
            onChange={updateField("minAffiliatePayoutNaira")}
            className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-700">
            Cancellation Non-Refundable Fee (%)
          </label>
          <input
            type="number"
            step="0.1"
            min="0"
            max="50"
            required
            value={form.cancellationRefundFeePercent}
            onChange={updateField("cancellationRefundFeePercent")}
            className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        {/* <div>
          <label className="block text-xs font-semibold text-ink-700">
            Transfer Fee Deduction (₦)
          </label>
          <input
            type="number"
            min="0"
            required
            value={form.paystackTransferFeeNaira}
            onChange={updateField("paystackTransferFeeNaira")}
            className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
        </div> */}

        {/* <div>
          <label className="block text-xs font-semibold text-ink-700">
            Stamp Duty Threshold (₦)
          </label>
          <input
            type="number"
            min="0"
            required
            value={form.stampDutyThresholdNaira}
            onChange={updateField("stampDutyThresholdNaira")}
            className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
        </div> */}

        {/* <div>
          <label className="block text-xs font-semibold text-ink-700">
            Electronic Money Transfer Levy / Stamp Duty (₦)
          </label>
          <input
            type="number"
            min="0"
            required
            value={form.stampDutyNaira}
            onChange={updateField("stampDutyNaira")}
            className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
        </div> */}
        <div>
          <label className="block text-xs font-semibold text-ink-700">
            Pre-event Withdrawal Percentage (Verified Users)
          </label>
          <input
            type="number"
            min="0"
            required
            value={form.verifiedPreEventCapPct}
            onChange={updateField("verifiedPreEventCapPct")}
            className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
        </div>
      </div>

      <button
        type="submit"
        className="rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-surface-0 hover:bg-brand-700"
      >
        Save Platform Settings
      </button>
    </form>
  );
}
