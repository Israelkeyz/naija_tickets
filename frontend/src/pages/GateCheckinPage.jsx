// src/pages/GateCheckinPage.jsx
// Aligned with gateController.js:
// - POST /gate/auth -> { eventSlug, gatePin, usherName }
// - GET /gate/manifest -> manifest tickets list
// - POST /gate/lookup -> { codeOrQr }
// - POST /gate/sync -> { scans: [{ clientScanId, codeOrQr, admitQuantity, method, scannedAt }] }
// - Shows a guest-count selector when remainingAdmissions > 1.
import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Scanner } from "@yudiel/react-qr-scanner";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Keyboard,
  RefreshCw,
  Search,
  ShieldAlert,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { apiRequest } from "../lib/api";
import ConfirmModal from "../components/ConfirmModal";

const OFFLINE_QUEUE_KEY = "naija_tickets_gate_offline_queue_v1";

function loadOfflineQueue() {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(items) {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function computeStatsFromManifest(manifestData, localAdmittedDelta = 0) {
  const tickets = manifestData?.tickets || [];
  const totalAdmitsExpected = tickets.reduce(
    (sum, t) => sum + (Number(t.admitsCount) || 1),
    0,
  );
  const manifestAdmitted = tickets.reduce(
    (sum, t) => sum + (Number(t.checkedInCount) || 0),
    0,
  );
  const checkedInTickets = tickets.filter(
    (t) => t.status === "CHECKED_IN" || (Number(t.checkedInCount) || 0) > 0,
  ).length;

  return {
    admittedGuests: manifestAdmitted + localAdmittedDelta,
    totalAdmitsExpected,
    checkedInTickets,
  };
}

export default function GateCheckinPage() {
  const [searchParams] = useSearchParams();

  const [eventSlug, setEventSlug] = useState(searchParams.get("event") || "");
  const [gatePin, setGatePin] = useState(searchParams.get("pin") || "");
  const [usherName, setUsherName] = useState("Gate Usher 1");

  const [gateToken, setGateToken] = useState("");
  const [eventInfo, setEventInfo] = useState(null);
  const [manifestData, setManifestData] = useState(null);
  const [localAdmittedDelta, setLocalAdmittedDelta] = useState(0);

  const [cameraActive, setCameraActive] = useState(true);
  const [manualCode, setManualCode] = useState("");
  const [selectedAdmitQty, setSelectedAdmitQty] = useState(1);
  const [lookupPreview, setLookupPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [offlineQueue, setOfflineQueue] = useState(() => loadOfflineQueue());

  const [lastResult, setLastResult] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);

  const [confirmState, setConfirmState] = useState({
    open: false,
    title: "",
    message: "",
    action: null,
  });

  const sessionUnlocked = Boolean(gateToken);

  useEffect(() => {
    saveOfflineQueue(offlineQueue);
  }, [offlineQueue]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const fetchGateManifest = useCallback(
    async (tokenToUse) => {
      const activeToken = tokenToUse || gateToken;
      if (!activeToken) return;
      try {
        const data = await apiRequest("/gate/manifest", {
          token: activeToken,
        });
        setManifestData(data);
        setLocalAdmittedDelta(0);
      } catch {
        // Keep cached manifest if offline
      }
    },
    [gateToken],
  );

  const handleUnlockGate = async (e) => {
    e.preventDefault();
    if (!eventSlug.trim() || !/^\d{6}$/.test(gatePin.trim())) {
      setLastResult({
        type: "err",
        outcome: "INVALID_PIN",
        message: "Gate PIN must be a 6-digit number.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiRequest("/gate/auth", {
        method: "POST",
        body: {
          eventSlug: eventSlug.trim(),
          gatePin: gatePin.trim(),
          usherName: usherName.trim() || "Gate Usher",
        },
      });

      const receivedToken = data?.gateToken || "";
      if (!receivedToken) {
        throw new Error("Gate authentication did not return a gateToken.");
      }

      setGateToken(receivedToken);
      setEventInfo(data?.event || null);
      setLastResult({
        type: "ok",
        outcome: "GATE_AUTHENTICATED",
        message: `Connected to ${data?.event?.title || eventSlug.trim()}.`,
      });

      await fetchGateManifest(receivedToken);
    } catch (err) {
      setLastResult({
        type: "err",
        outcome: err.code || "AUTH_FAILED",
        message: err.message || "Invalid event slug or gate PIN.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const sendScansToServer = useCallback(
    async (scanItems) => {
      const res = await apiRequest("/gate/sync", {
        method: "POST",
        token: gateToken,
        body: { scans: scanItems },
      });
      return res?.results || [];
    },
    [gateToken],
  );

  const handleLookupTicket = useCallback(
    async (rawInput, method = "MANUAL_CODE") => {
      const cleanValue = String(rawInput || "").trim();
      if (!cleanValue || submitting || !gateToken) return;

      if (!isOnline) {
        const offlineScan = {
          clientScanId: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          codeOrQr: cleanValue,
          method,
          scannedAt: new Date().toISOString(),
        };
        setOfflineQueue((prev) => [...prev, offlineScan]);
        setLocalAdmittedDelta((d) => d + 1);
        setLookupPreview(null);
        setLastResult({
          type: "warn",
          outcome: "QUEUED_OFFLINE",
          message: `Offline: queued "${cleanValue}" for batch sync.`,
        });
        return;
      }

      setSubmitting(true);
      try {
        const res = await apiRequest("/gate/lookup", {
          method: "POST",
          token: gateToken,
          body: { codeOrQr: cleanValue },
        });

        setLookupPreview({
          ...res,
          rawInput: cleanValue,
          method,
        });

        const remaining = Number(res?.ticket?.remainingAdmissions) || 1;
        setSelectedAdmitQty(Math.max(1, remaining));

        if (!res?.found || res?.verdict !== "READY_TO_CHECK_IN") {
          setLastResult({
            type: "warn",
            outcome: res?.verdict || "NOT_READY",
            message: res?.message || "Ticket cannot be checked in.",
          });
        } else {
          setLastResult({
            type: "ok",
            outcome: res.verdict,
            message: `${res.ticket?.ticketCode} (${res.ticket?.holderName}) — ${res.ticket?.remainingAdmissions}/${res.ticket?.admitsCount} remaining.`,
          });
        }
      } catch (err) {
        if (!navigator.onLine || err.status === 0) {
          const offlineScan = {
            clientScanId: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            codeOrQr: cleanValue,
            method,
            scannedAt: new Date().toISOString(),
          };
          setOfflineQueue((prev) => [...prev, offlineScan]);
          setLastResult({
            type: "warn",
            outcome: "QUEUED_OFFLINE",
            message: `Network dropped: queued "${cleanValue}" for sync.`,
          });
        } else {
          setLastResult({
            type: "err",
            outcome: err.code || "LOOKUP_ERROR",
            message: err.message || "Lookup failed.",
          });
        }
      } finally {
        setSubmitting(false);
      }
    },
    [gateToken, isOnline, submitting],
  );

  const approveAdmission = useCallback(
    async (codeOrQr, method = "MANUAL_CODE", qty = 1) => {
      if (!codeOrQr || submitting || !gateToken) return;
      const clampedQty = Math.max(1, Number(qty) || 1);
      const scanItem = {
        clientScanId: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        codeOrQr,
        admitQuantity: clampedQty,
        method,
        scannedAt: new Date().toISOString(),
      };

      if (!isOnline) {
        setOfflineQueue((prev) => [...prev, scanItem]);
        setLocalAdmittedDelta((d) => d + clampedQty);
        setLookupPreview(null);
        setLastResult({
          type: "warn",
          outcome: "QUEUED_OFFLINE",
          message: `Offline: queued admission of ${clampedQty} guest(s) for ${codeOrQr}.`,
        });
        return;
      }

      setSubmitting(true);
      try {
        const [itemResult] = await sendScansToServer([scanItem]);
        const ok = itemResult?.outcome === "APPROVED";

        setLastResult({
          type: ok ? "ok" : "warn",
          outcome: itemResult?.outcome || "DONE",
          message: itemResult?.message || `Processed ${codeOrQr}`,
        });

        setRecentLogs((prev) =>
          [
            {
              id: scanItem.clientScanId,
              ticketCode: itemResult?.ticketCode || codeOrQr,
              method: itemResult?.method || method,
              admittedQty: itemResult?.admittedQty ?? 0,
              outcome: itemResult?.outcome || "UNKNOWN",
              scannedAt: scanItem.scannedAt,
            },
            ...prev,
          ].slice(0, 25),
        );

        setLookupPreview(null);
        await fetchGateManifest(gateToken);
      } catch (err) {
        setLastResult({
          type: "err",
          outcome: err.code || "CHECKIN_ERROR",
          message: err.message || "Could not record check-in.",
        });
      } finally {
        setSubmitting(false);
      }
    },
    [gateToken, isOnline, submitting, sendScansToServer, fetchGateManifest],
  );

  const syncOfflineQueueNow = useCallback(async () => {
    if (offlineQueue.length === 0 || !isOnline || syncing || !gateToken) return;
    setSyncing(true);
    try {
      const batchResults = await sendScansToServer(offlineQueue);
      const approvedCount = batchResults.filter(
        (r) => r.outcome === "APPROVED",
      ).length;

      setRecentLogs((prev) =>
        [
          ...batchResults.map((r, i) => ({
            id: r.clientScanId || `sync-${Date.now()}-${i}`,
            ticketCode: r.ticketCode,
            method: r.method,
            admittedQty: r.admittedQty ?? 0,
            outcome: r.outcome,
            scannedAt: new Date().toISOString(),
          })),
          ...prev,
        ].slice(0, 25),
      );

      setOfflineQueue([]);
      setLocalAdmittedDelta(0);
      await fetchGateManifest(gateToken);

      setLastResult({
        type: "ok",
        outcome: "SYNC_COMPLETE",
        message: `Synced ${batchResults.length} queued scan(s) (${approvedCount} approved).`,
      });
    } catch (err) {
      setLastResult({
        type: "err",
        outcome: "SYNC_FAILED",
        message: err.message || "Could not sync offline scans yet.",
      });
    } finally {
      setSyncing(false);
    }
  }, [
    offlineQueue,
    isOnline,
    syncing,
    gateToken,
    sendScansToServer,
    fetchGateManifest,
  ]);

  useEffect(() => {
    if (isOnline && sessionUnlocked && offlineQueue.length > 0) {
      syncOfflineQueueNow();
    }
  }, [isOnline, sessionUnlocked, offlineQueue.length, syncOfflineQueueNow]);

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    const code = manualCode.trim();
    setManualCode("");
    handleLookupTicket(code, "MANUAL_CODE");
  };

  const handleQrScan = (detectedCodes) => {
    const rawValue = detectedCodes?.[0]?.rawValue;
    if (!rawValue || submitting) return;
    handleLookupTicket(rawValue, "QR_SCAN");
  };

  const handleLockGate = () => {
    setGateToken("");
    setEventInfo(null);
    setManifestData(null);
    setLookupPreview(null);
    setRecentLogs([]);
    setLastResult(null);
  };

  if (!sessionUnlocked) {
    return (
      <div className="mx-auto max-w-md px-4 py-10">
        <form
          onSubmit={handleUnlockGate}
          className="space-y-4 rounded-2xl border border-surface-200 bg-surface-0 p-6 shadow-sm"
        >
          <h1 className="text-xl font-extrabold text-ink-900">
            Usher Gate Check-In
          </h1>
          <p className="text-xs text-ink-500">
            Authenticate with the event slug and 6-digit Gate PIN to load the
            gate manifest.
          </p>

          <div>
            <label className="block text-xs font-semibold text-ink-700">
              Event Slug
            </label>
            <input
              type="text"
              required
              value={eventSlug}
              onChange={(e) => setEventSlug(e.target.value)}
              placeholder="e.g. makurdi-groove-night"
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700">
              Gate PIN
            </label>
            <input
              type="text"
              required
              maxLength={6}
              value={gatePin}
              onChange={(e) => setGatePin(e.target.value)}
              placeholder="6-digit PIN"
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 font-mono text-sm tracking-widest"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700">
              Usher Name / Gate
            </label>
            <input
              type="text"
              required
              value={usherName}
              onChange={(e) => setUsherName(e.target.value)}
              placeholder="e.g. Main Gate Usher"
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          {lastResult && (
            <div className="rounded-xl bg-danger-100 px-3.5 py-2.5 text-xs font-semibold text-danger-700">
              {lastResult.message}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-surface-0 hover:bg-brand-700 disabled:opacity-50"
          >
            {submitting ? "Authenticating Usher..." : "Unlock Gate Scanner"}
          </button>
        </form>
      </div>
    );
  }

  const gateStats = computeStatsFromManifest(manifestData, localAdmittedDelta);
  const previewTicket = lookupPreview?.ticket || null;
  const remainingAdmissions = Number(previewTicket?.remainingAdmissions) || 0;
  const isGroupPassWithMultipleLeft =
    lookupPreview?.found &&
    lookupPreview?.verdict === "READY_TO_CHECK_IN" &&
    remainingAdmissions > 1;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      {/* Top Status & Offline Sync Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-4">
        <div className="flex flex-wrap items-center gap-3">
          {isOnline ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success-100 px-3 py-1 text-xs font-bold text-success-700">
              <Wifi className="h-3.5 w-3.5" />
              Online
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-100 px-3 py-1 text-xs font-bold text-warning-700">
              <WifiOff className="h-3.5 w-3.5" />
              Offline Mode
            </span>
          )}
          <span className="text-xs text-ink-600">
            Event:{" "}
            <strong className="text-ink-900">
              {eventInfo?.title || eventSlug}
            </strong>{" "}
            • Usher: <strong>{usherName}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchGateManifest(gateToken)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-surface-300 px-3 py-2 text-xs font-semibold text-ink-700 hover:bg-surface-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Manifest
          </button>

          <button
            type="button"
            onClick={() =>
              setConfirmState({
                open: true,
                title: "Sync Offline Scans",
                message: `Sync ${offlineQueue.length} queued offline scan(s) to the server now?`,
                action: syncOfflineQueueNow,
              })
            }
            disabled={!isOnline || offlineQueue.length === 0 || syncing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-surface-0 hover:bg-brand-700 disabled:opacity-40"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
            />
            Sync Queue ({offlineQueue.length})
          </button>

          <button
            type="button"
            onClick={handleLockGate}
            className="rounded-xl border border-surface-300 px-3 py-2 text-xs font-semibold text-ink-700 hover:bg-surface-100"
          >
            Lock Gate
          </button>
        </div>
      </div>

      {/* Live Gate Counters */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-surface-200 bg-surface-0 p-4">
          <p className="text-xs text-ink-500">Guests Admitted</p>
          <p className="mt-1 text-2xl font-extrabold text-brand-700">
            {gateStats.admittedGuests}
          </p>
        </div>
        <div className="rounded-2xl border border-surface-200 bg-surface-0 p-4">
          <p className="text-xs text-ink-500">Total Expected Admits</p>
          <p className="mt-1 text-2xl font-extrabold text-ink-900">
            {gateStats.totalAdmitsExpected}
          </p>
        </div>
        <div className="rounded-2xl border border-surface-200 bg-surface-0 p-4">
          <p className="text-xs text-ink-500">Tickets Checked In</p>
          <p className="mt-1 text-2xl font-extrabold text-ink-900">
            {gateStats.checkedInTickets}
          </p>
        </div>
        <div className="rounded-2xl border border-surface-200 bg-surface-0 p-4">
          <p className="text-xs text-ink-500">Pending Offline Scans</p>
          <p className="mt-1 text-2xl font-extrabold text-accent-700">
            {offlineQueue.length}
          </p>
        </div>
      </div>

      {/* Latest Status Banner */}
      {lastResult && (
        <div
          className={`flex items-center gap-3 rounded-2xl border px-5 py-4 text-sm font-semibold ${
            lastResult.type === "ok"
              ? "border-success-200 bg-success-100 text-success-700"
              : lastResult.type === "warn"
                ? "border-warning-200 bg-warning-100 text-warning-700"
                : "border-danger-200 bg-danger-100 text-danger-700"
          }`}
        >
          {lastResult.type === "ok" ? (
            <CheckCircle2 className="h-5 w-5 shrink-0" />
          ) : (
            <ShieldAlert className="h-5 w-5 shrink-0" />
          )}
          <div>
            <span className="mr-2 rounded-md bg-surface-0/70 px-2 py-0.5 font-mono text-xs">
              {lastResult.outcome}
            </span>
            <span>{lastResult.message}</span>
          </div>
        </div>
      )}

      {/* Lookup Preview Card — shows guest count chooser only when remainingAdmissions > 1 */}
      {lookupPreview?.found && previewTicket && (
        <div className="space-y-4 rounded-2xl border border-brand-200 bg-brand-50/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 text-xs sm:text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-base font-extrabold text-brand-800">
                  {previewTicket.ticketCode}
                </span>
                <span className="rounded-full bg-surface-0 px-2.5 py-0.5 text-xs font-semibold text-ink-800">
                  {previewTicket.tierName}
                </span>
                <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-800">
                  {lookupPreview.verdict}
                </span>
              </div>
              <p className="font-bold text-ink-900">
                Holder: {previewTicket.holderName}
              </p>
              <p className="text-ink-600">
                Admitted: {previewTicket.checkedInCount} /{" "}
                {previewTicket.admitsCount} • Remaining:{" "}
                <strong>{remainingAdmissions}</strong>
              </p>
            </div>

            {lookupPreview.verdict === "READY_TO_CHECK_IN" && (
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  approveAdmission(
                    previewTicket.ticketCode,
                    lookupPreview.method || "MANUAL_CODE",
                    isGroupPassWithMultipleLeft ? selectedAdmitQty : 1,
                  )
                }
                className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-surface-0 hover:bg-brand-700 disabled:opacity-50"
              >
                {isGroupPassWithMultipleLeft
                  ? `Admit ${selectedAdmitQty} of ${remainingAdmissions} Guest${
                      selectedAdmitQty > 1 ? "s" : ""
                    }`
                  : "Approve Check-In (1 Guest)"}
              </button>
            )}
          </div>

          {isGroupPassWithMultipleLeft && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-surface-0 p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink-800 sm:text-sm">
                <Users className="h-4 w-4 text-brand-600" />
                <span>
                  Group / Table Pass ({remainingAdmissions} spots remaining) —
                  Choose guests to admit:
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Number of people to admit"
                  value={selectedAdmitQty}
                  onChange={(e) => setSelectedAdmitQty(Number(e.target.value))}
                  className="rounded-xl border border-surface-300 bg-surface-0 px-3 py-1.5 text-xs font-bold text-ink-900 sm:text-sm"
                >
                  {Array.from(
                    { length: remainingAdmissions },
                    (_, idx) => idx + 1,
                  ).map((num) => (
                    <option key={num} value={num}>
                      {num} {num === 1 ? "person" : "people"}
                      {num === remainingAdmissions ? " (All remaining)" : ""}
                    </option>
                  ))}
                </select>

                {selectedAdmitQty !== remainingAdmissions && (
                  <button
                    type="button"
                    onClick={() => setSelectedAdmitQty(remainingAdmissions)}
                    className="rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                  >
                    Select All ({remainingAdmissions})
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Scanner + Manual Lookup Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-surface-200 bg-surface-0 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink-900">
              QR Pass Scanner
            </h2>
            <button
              type="button"
              onClick={() => setCameraActive((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-surface-300 px-3 py-1.5 text-xs font-semibold text-ink-700 hover:bg-surface-100"
            >
              {cameraActive ? (
                <>
                  <CameraOff className="h-3.5 w-3.5" />
                  Pause Camera
                </>
              ) : (
                <>
                  <Camera className="h-3.5 w-3.5" />
                  Start Camera
                </>
              )}
            </button>
          </div>

          <div className="aspect-square max-h-80 w-full overflow-hidden rounded-xl bg-ink-950">
            {cameraActive ? (
              <Scanner
                onScan={handleQrScan}
                constraints={{ facingMode: "environment" }}
                scanDelay={1200}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-ink-400">
                Camera paused
              </div>
            )}
          </div>
        </div>

        <form
          onSubmit={handleManualSubmit}
          className="flex flex-col justify-between space-y-4 rounded-2xl border border-surface-200 bg-surface-0 p-5"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Keyboard className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-ink-900">
                Ticket Code Lookup
              </h2>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-700">
                Ticket Code (e.g. NG-84K9-M7)
              </label>
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                placeholder="NG-XXXX-XX"
                className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 font-mono text-sm uppercase"
              />
              <p className="mt-1.5 text-xs text-ink-500">
                For group or table passes with multiple remaining guests, you
                can select how many people to admit right after lookup.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !manualCode.trim()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-surface-0 hover:bg-brand-700 disabled:opacity-50"
          >
            <Search className="h-4 w-4" />
            {submitting ? "Looking Up..." : "Lookup Ticket"}
          </button>
        </form>
      </div>

      {/* Recent Check-In Logs */}
      <div className="rounded-2xl border border-surface-200 bg-surface-0 p-5">
        <h3 className="text-base font-bold text-ink-900">
          Recent Gate Activity
        </h3>
        {recentLogs.length === 0 ? (
          <p className="mt-2 text-xs text-ink-500">
            No check-ins recorded yet in this session.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-surface-100 text-xs sm:text-sm">
            {recentLogs.map((log, idx) => (
              <div
                key={log.id || `${log.ticketCode}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <div>
                  <span className="font-mono font-bold text-ink-900">
                    {log.ticketCode}
                  </span>{" "}
                  {log.method && (
                    <span className="text-ink-500">• {log.method}</span>
                  )}
                  {log.admittedQty > 0 && (
                    <span className="ml-2 text-brand-700">
                      +{log.admittedQty} admitted
                    </span>
                  )}
                </div>
                <span className="rounded-full bg-surface-100 px-2.5 py-0.5 text-xs font-semibold text-ink-700">
                  {log.outcome}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        variant="brand"
        confirmText="Sync Now"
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
