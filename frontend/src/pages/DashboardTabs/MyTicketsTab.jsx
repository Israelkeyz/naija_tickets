import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { apiRequest } from "../../lib/api";
import { formatEventDate } from "../../lib/format";
import { QRCodeSVG } from "qrcode.react";

export default function MyTicketsTab({ token }) {
  const { data, isLoading } = useQuery({
    queryKey: ["my-tickets"],
    queryFn: () => apiRequest("/users/me/tickets", { token }),
  });

  if (isLoading) {
    return <div className="h-48 animate-pulse rounded-2xl bg-surface-200" />;
  }

  const tickets = data?.tickets || [];
  if (tickets.length === 0) {
    return (
      <div className="rounded-2xl border border-surface-200 bg-surface-0 p-8 text-center">
        <p className="font-semibold text-ink-800">
          No tickets in your wallet yet
        </p>
        <Link
          to="/events"
          className="mt-3 inline-block rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-surface-0"
        >
          Browse Events
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {tickets.map((t) => (
        <div
          key={t.id}
          className="flex items-center justify-between gap-4 rounded-2xl border border-surface-200 bg-surface-0 p-5"
        >
          <div className="space-y-1">
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
              {t.tier?.name || "Pass"}
            </span>
            <p className="font-mono text-lg font-extrabold text-brand-700">
              {t.ticketCode}
            </p>
            <p className="text-sm font-bold text-ink-900">{t.event?.title}</p>
            <p className="text-xs text-ink-500">
              {t.event?.venueName}, {t.event?.city} •{" "}
              {formatEventDate(t.event?.startTime)}
            </p>
            <p className="text-xs text-ink-600">
              Admits {t.admitsCount} • Status: <strong>{t.status}</strong>
            </p>
          </div>
          <div className="rounded-xl border border-surface-200 bg-surface-0 p-2">
            <QRCodeSVG value={t.qrPayload} size={104} />
          </div>
        </div>
      ))}
    </div>
  );
}
