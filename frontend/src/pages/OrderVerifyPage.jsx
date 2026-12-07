// pages/OrderVerifyPage.jsx
// Verifies Paystack payment via GET /orders/:orderRef/verify and renders issued ticket codes.
import { useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Ticket } from "lucide-react";
import { apiRequest } from "../lib/api";
import { formatNaira } from "../lib/format";

export default function OrderVerifyPage() {
  const { orderRef } = useParams();
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") || "";

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["verify-order", orderRef],
    queryFn: () => apiRequest(`/orders/${encodeURIComponent(orderRef)}/verify`),
    enabled: Boolean(orderRef),
    retry: 1,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-base font-semibold text-ink-800">
          Confirming your payment and issuing tickets...
        </p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-danger-200 bg-danger-50 p-6">
          <h2 className="text-lg font-bold text-danger-700">
            Payment Verification Pending
          </h2>
          <p className="mt-2 text-sm text-danger-700">
            {error?.message || "Could not confirm payment yet."}
          </p>
          {email && (
            <p className="mt-2 text-xs text-ink-600">
              Order Reference: <strong className="font-mono">{orderRef}</strong>
            </p>
          )}
        </div>
      </div>
    );
  }

  const order = data?.order;
  const tickets = data?.tickets || [];

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-success-200 bg-success-50 p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-success-600" />
        <h1 className="mt-3 text-2xl font-extrabold text-ink-900">
          Tickets Confirmed!
        </h1>
        <p className="mt-1 text-sm text-ink-700">
          Order <span className="font-mono font-bold">{order?.orderRef}</span> •
          Paid <strong>{formatNaira(order?.totalPaidKobo)}</strong>
        </p>
      </div>

      <div className="mt-6 space-y-4">
        {tickets.map((t) => (
          <div
            key={t.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-surface-200 bg-surface-0 p-5 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-brand-50 p-2.5 text-brand-700">
                <Ticket className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                  Holder: {t.holderName}
                </p>
                <p className="mt-0.5 font-mono text-xl font-extrabold text-brand-700">
                  {t.ticketCode}
                </p>
                <p className="mt-1 text-xs text-ink-600">
                  Admits {t.admitsCount}{" "}
                  {t.admitsCount === 1 ? "guest" : "guests"} • Status:{" "}
                  <span className="font-semibold text-success-700">
                    {t.status}
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-surface-50 p-3 text-xs text-ink-500 sm:max-w-xs">
              <p className="font-semibold text-ink-700">Gate Check-In</p>
              <p className="mt-0.5">
                Show QR pass or give code{" "}
                <span className="font-mono">{t.ticketCode}</span> to the usher.
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
