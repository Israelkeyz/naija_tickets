// src/pages/OrderTicketsPage.jsx
// Displays tickets for a guest (via ?email=) or signed-in buyer, with scannable QR codes & PNG download.
import { useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { Calendar, Download, MapPin, Printer, Ticket } from "lucide-react";
import { apiRequest } from "../lib/api";
import { formatEventDate, formatNaira } from "../lib/format";
import { useAppStore } from "../store/useAppStore";

function TicketPassCard({ ticket, event }) {
  const qrWrapperRef = useRef(null);

  // Converts the rendered SVG QR code inside this card into a downloadable PNG file
  const handleDownloadQrPng = () => {
    const svgEl = qrWrapperRef.current?.querySelector("svg");
    if (!svgEl) return;

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgString], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const size = 512;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);

      const pngUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = pngUrl;
      link.download = `${ticket.ticketCode}.png`;
      link.click();

      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="flex flex-col justify-between gap-5 rounded-2xl border border-surface-200 bg-surface-0 p-5 shadow-xs sm:flex-row sm:items-center">
      {/* Left: Ticket Info & Short Code */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-semibold text-brand-800">
            <Ticket className="h-3.5 w-3.5" />
            {ticket.ticketTier?.name || "Admission Pass"}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              ticket.status === "REFUNDED"
                ? "bg-danger-100 text-danger-700"
                : "bg-success-100 text-success-700"
            }`}
          >
            {ticket.status}
          </span>
        </div>

        <p className="pt-1 font-mono text-2xl font-extrabold tracking-wide text-brand-700">
          {ticket.ticketCode}
        </p>

        <p className="text-sm font-medium text-ink-800">
          Holder: {ticket.holderName}
        </p>
        <p className="text-xs text-ink-600">
          Admits {ticket.admitsCount}{" "}
          {ticket.admitsCount === 1 ? "guest" : "guests"} • Checked in:{" "}
          {ticket.checkedInCount}/{ticket.admitsCount}
        </p>

        {event && (
          <div className="pt-2 text-xs text-ink-500">
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-brand-600" />
              {event.venueName}, {event.city}, {event.state}
            </p>
            <p className="mt-1 flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-brand-600" />
              {formatEventDate(event.startTime)}
            </p>
          </div>
        )}
      </div>

      {/* Right: Scannable QR Code + Download Button */}
      <div className="flex flex-col items-center gap-2.5 rounded-xl border border-surface-200 bg-surface-50 p-4">
        <div ref={qrWrapperRef} className="rounded-lg bg-surface-0 p-2">
          <QRCodeSVG value={ticket.qrPayload} size={136} level="M" />
        </div>
        <button
          type="button"
          onClick={handleDownloadQrPng}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-surface-0 hover:bg-brand-700"
        >
          <Download className="h-3.5 w-3.5" />
          Download QR
        </button>
      </div>
    </div>
  );
}

export default function OrderTicketsPage() {
  const { orderRef } = useParams();
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") || "";
  const accessToken = useAppStore((s) => s.accessToken);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["order-tickets", orderRef, email],
    queryFn: () =>
      apiRequest(`/orders/${encodeURIComponent(orderRef)}/tickets`, {
        token: accessToken,
        params: email ? { email } : undefined,
      }),
    enabled: Boolean(orderRef),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14">
        <div className="h-64 animate-pulse rounded-2xl bg-surface-200" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 text-center">
        <div className="rounded-2xl border border-danger-200 bg-danger-50 p-6">
          <h1 className="text-lg font-bold text-danger-700">
            Unable to Load Tickets
          </h1>
          <p className="mt-2 text-sm text-danger-700">
            {error?.message ||
              "Include ?email=your@email.com in the URL or sign in to view your order tickets."}
          </p>
          <Link
            to="/events"
            className="mt-4 inline-block rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-surface-0"
          >
            Browse Events
          </Link>
        </div>
      </div>
    );
  }

  const order = data?.order;
  const event = data?.event;
  const tickets = data?.tickets || [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-surface-200 bg-surface-0 p-6">
        <div>
          <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-800">
            Order {order?.orderRef}
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-ink-900">
            {event?.title || "Your Event Tickets"}
          </h1>
          <p className="mt-1 text-xs text-ink-500 sm:text-sm">
            Buyer: <strong>{order?.buyerName}</strong> ({order?.buyerEmail}) •
            Total Paid: <strong>{formatNaira(order?.totalPaidKobo)}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl border border-surface-300 bg-surface-0 px-4 py-2 text-xs font-semibold text-ink-800 hover:bg-surface-100 sm:text-sm"
        >
          <Printer className="h-4 w-4" />
          Print / Save PDF
        </button>
      </div>

      <div className="mt-6 space-y-4">
        {tickets.map((ticket) => (
          <TicketPassCard key={ticket.id} ticket={ticket} event={event} />
        ))}
      </div>
    </div>
  );
}
