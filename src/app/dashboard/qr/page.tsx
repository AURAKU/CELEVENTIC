"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  QrCode,
  ScanLine,
  Wifi,
  WifiOff,
  Download,
  Upload,
  Hash,
  Keyboard,
  Camera,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EventPicker } from "@/components/dashboard/event-picker";
import { useEventContext } from "@/hooks/use-event-context";
import { AdmissionScanFeedback, type AdmissionFeedbackStatus } from "@/components/qr/admission-scan-feedback";
import { isManualAdmissionCode } from "@/lib/qr/manual-code-pattern";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  saveOfflinePackage,
  getOfflinePackage,
  validateOfflineToken,
  recordOfflineScan,
  getPendingOfflineScans,
  markScansSynced,
  type OfflinePackage,
} from "@/lib/offline-qr-client";

type Mode = "online" | "offline";
type Translate = (key: string, params?: Record<string, string | number>) => string;

interface VerifyResult {
  status: AdmissionFeedbackStatus;
  guest?: { id?: string; name: string } | null;
  ticket?: { name: string } | null;
  event?: { title: string } | null;
  selectedEventTitle?: string | null;
  admittedAt?: string | null;
  serial?: string | null;
  qrType?: string;
  offline?: boolean;
  feedback?: string | null;
}

function statusLabel(status: AdmissionFeedbackStatus, t: Translate, result?: VerifyResult | null) {
  if (status === "valid") {
    if (result?.ticket) return t("qr_admission.gate_ticket_admitted");
    if (result?.guest) return t("qr_admission.gate_guest_admitted");
    return t("qr_admission.gate_admitted");
  }
  if (status === "already_checked_in") {
    if (result?.guest) return t("qr_admission.gate_guest_already");
    if (result?.ticket) return t("qr_admission.gate_ticket_already");
    return t("qr_admission.gate_already");
  }
  const map: Record<string, string> = {
    invalid: t("qr_admission.gate_invalid"),
    expired: t("qr_admission.gate_expired"),
    not_found: t("qr_admission.gate_not_found"),
    wrong_event: t("qr_admission.gate_wrong_event"),
    wrong_pass: t("qr_admission.gate_wrong_pass"),
    revoked: t("qr_admission.qr_revoked"),
    refunded: t("qr_admission.qr_refunded"),
    cancelled: t("qr_admission.qr_cancelled"),
  };
  return map[status] ?? status;
}

export default function QrVerifyPage() {
  const { t } = useLocale();
  const { events, eventId, setEventId, loading: eventsLoading } = useEventContext();
  const [mode, setMode] = useState<Mode>("online");
  const [token, setToken] = useState("");
  const [gate, setGate] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [offlinePkg, setOfflinePkg] = useState<OfflinePackage | null>(null);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [deviceName, setDeviceName] = useState("");
  const [syncStatus, setSyncStatus] = useState("");
  const [isOnline, setIsOnline] = useState(true);

  const selectedEventTitle = useMemo(
    () => events.find((e) => e.id === eventId)?.title ?? null,
    [events, eventId]
  );

  const isFourDigit = isManualAdmissionCode(token.trim());

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    if (eventId) setOfflinePkg(getOfflinePackage(eventId));
    else setOfflinePkg(null);
  }, [eventId]);

  // Prefer offline mode automatically when the network drops and a pack exists
  useEffect(() => {
    if (!isOnline && eventId && getOfflinePackage(eventId)) setMode("offline");
  }, [isOnline, eventId]);

  function normalizeTokenInput(raw: string) {
    const v = raw.trim();
    // Fast path for gate staff typing the guest’s 4-digit code
    if (/^\d{0,4}$/.test(v)) return v.replace(/\D/g, "").slice(0, 4);
    return v;
  }

  async function verifyQr(e: React.FormEvent) {
    e.preventDefault();
    if (!eventId) {
      setError(t("qr_admission.gate_select_event"));
      return;
    }

    const trimmed = token.trim();
    if (!trimmed) {
      setError(t("qr_admission.gate_enter_code"));
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    const useOffline = mode === "offline" || !isOnline;

    if (useOffline) {
      const pkg = getOfflinePackage(eventId);
      if (!pkg) {
        setError(t("qr_admission.gate_no_pack"));
        setLoading(false);
        return;
      }

      const validation = await validateOfflineToken(eventId, trimmed);
      recordOfflineScan(eventId, {
        qrToken: validation.syncToken ?? trimmed,
        result: validation.result,
        guestId: validation.guestId,
        ticketId: validation.ticketId,
        scannedAt: new Date().toISOString(),
      });

      const status: AdmissionFeedbackStatus =
        validation.result === "VALID"
          ? "valid"
          : validation.result === "ALREADY_USED"
            ? "already_checked_in"
            : "invalid";

      const name = validation.name;
      const eventLabel = selectedEventTitle ?? t("qr_admission.qr_this_event");
      const feedback =
        status === "valid"
          ? name
            ? t("qr_admission.qr_welcome_named", { name, event: eventLabel })
            : t("qr_admission.qr_welcome", { event: eventLabel })
          : status === "already_checked_in"
            ? name
              ? t("qr_admission.qr_already_named", { name })
              : t("qr_admission.qr_already")
            : isFourDigit
              ? t("qr_admission.gate_code_miss")
              : t("qr_admission.gate_pass_miss");

      setResult({
        status,
        guest: validation.guestId && name ? { id: validation.guestId, name } : null,
        ticket: validation.ticketId && name ? { name } : null,
        event: selectedEventTitle ? { title: selectedEventTitle } : null,
        selectedEventTitle,
        offline: true,
        feedback,
      });
      setOfflinePkg(getOfflinePackage(eventId));
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/qr/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: trimmed,
          eventId,
          gate: gate || undefined,
        }),
      });
      const data = await res.json();
      const payload = data.data as VerifyResult | undefined;

      if (!payload && !res.ok) {
        setError(data.error || t("qr_admission.gate_verify_fail"));
        setLoading(false);
        return;
      }

      setResult({
        status: (data.status as AdmissionFeedbackStatus) ?? payload?.status ?? "invalid",
        guest: payload?.guest ?? null,
        ticket: payload?.ticket ?? null,
        event: payload?.event ?? null,
        selectedEventTitle: payload?.selectedEventTitle ?? selectedEventTitle,
        admittedAt: payload?.admittedAt ?? null,
        serial: payload?.serial ?? null,
        qrType: payload?.qrType,
        feedback: payload?.feedback ?? (data.error || null),
      });
      if (!res.ok && data.error && !payload?.feedback) setError(data.error);
    } catch {
      if (getOfflinePackage(eventId)) {
        setMode("offline");
        setError(t("qr_admission.gate_network_offline"));
      } else {
        setError(t("qr_admission.gate_checkin_fail"));
      }
    } finally {
      setLoading(false);
    }
  }

  async function downloadPackage() {
    if (!eventId) return;
    setLoading(true);
    setError("");
    const res = await fetch(`/api/qr/offline?eventId=${eventId}`);
    const d = await res.json();
    if (res.ok) {
      saveOfflinePackage(eventId, d.data);
      setOfflinePkg(d.data);
      setSyncStatus(
        t("qr_admission.gate_pkg_ready", {
          guests: d.data.guests.length,
          tickets: d.data.tickets.length,
        })
      );
    } else {
      setError(d.error);
    }
    setLoading(false);
  }

  async function registerDevice() {
    if (!eventId || !deviceName) return;
    const res = await fetch("/api/qr/offline", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "register", eventId, deviceName }),
    });
    const d = await res.json();
    if (res.ok) {
      setDeviceId(d.data.id);
      setSyncStatus(t("qr_admission.gate_device_ok", { name: d.data.deviceName }));
    } else {
      setError(d.error);
    }
  }

  async function syncOffline() {
    if (!deviceId || !eventId) return;
    const pending = getPendingOfflineScans(eventId);
    if (pending.length === 0) {
      setSyncStatus(t("qr_admission.gate_sync_none"));
      return;
    }
    setLoading(true);
    const res = await fetch("/api/qr/offline", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "bulk_checkin",
        deviceId,
        checkins: pending.map((s) => ({
          qrToken: s.qrToken,
          result: s.result as "VALID" | "INVALID" | "ALREADY_USED",
          guestId: s.guestId,
          ticketId: s.ticketId,
        })),
      }),
    });
    const d = await res.json();
    if (res.ok) {
      markScansSynced(
        eventId,
        pending.map((s) => s.id)
      );
      setSyncStatus(t("qr_admission.gate_synced", { n: d.data.synced, conflicts: d.data.conflicts }));
    } else {
      setError(d.error);
    }
    setLoading(false);
  }

  return (
    <div data-tour="qr-admission-hub" className="max-w-2xl mx-auto space-y-6">
      <span data-tour="qr-admission-passes" className="sr-only" />
      <span data-tour="qr-admission-offline" className="sr-only" />

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">{t("qr_admission.gate_title")}</h1>
          <p className="page-subtitle">
            {t("qr_admission.gate_lede")}
          </p>
        </div>
        <Link
          href="/dashboard/qr-admission"
          className="group relative inline-flex shrink-0 items-center gap-3 overflow-hidden rounded-2xl bg-brand-600 px-4 py-3 text-white shadow-lg shadow-brand-600/25 transition-all duration-200 hover:bg-brand-700 hover:shadow-xl hover:shadow-brand-600/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 active:scale-[0.98]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20 transition-transform duration-200 group-hover:scale-105">
            <Camera className="h-5 w-5" aria-hidden />
          </span>
          <span className="text-left leading-tight pr-1">
            <span className="block text-sm font-semibold tracking-tight">{t("qr_admission.gate_scan_here")}</span>
            <span className="block text-[11px] font-medium text-white/80">{t("qr_admission.gate_scan_lede")}</span>
          </span>
          <ArrowRight
            className="h-4 w-4 shrink-0 opacity-80 transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isOnline ? (
          <Badge variant="success" className="gap-1">
            <Wifi className="h-3 w-3" /> {t("qr_admission.qr_online")}
          </Badge>
        ) : (
          <Badge variant="warning" className="gap-1">
            <WifiOff className="h-3 w-3" /> {t("qr_admission.qr_offline")}
          </Badge>
        )}
        <div className="flex rounded-lg border overflow-hidden ml-auto">
          <button
            type="button"
            onClick={() => setMode("online")}
            className={`px-4 py-2 text-sm ${mode === "online" ? "bg-brand-600 text-white" : "bg-white"}`}
          >
            {t("qr_admission.qr_online")}
          </button>
          <button
            type="button"
            onClick={() => setMode("offline")}
            className={`px-4 py-2 text-sm ${mode === "offline" ? "bg-brand-600 text-white" : "bg-white"}`}
          >
            {t("qr_admission.qr_offline")}
          </button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          <EventPicker events={events} value={eventId} onChange={setEventId} loading={eventsLoading} />
          <p className="text-xs text-slate-500 mt-2">
            {t("qr_admission.gate_event_required")}
          </p>
        </CardContent>
      </Card>

      {mode === "offline" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Download className="h-4 w-4" /> {t("qr_admission.gate_offline_pkg")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-slate-600">
              {t("qr_admission.gate_offline_lede")}
            </p>
            <Button onClick={() => void downloadPackage()} disabled={!eventId || loading} className="w-full">
              <Download className="h-4 w-4" /> {t("qr_admission.gate_download_pkg")}
            </Button>
            {offlinePkg && (
              <p className="text-xs text-slate-500">
                {t("qr_admission.gate_cached", {
                  guests: offlinePkg.guests.length,
                  tickets: offlinePkg.tickets.length,
                  when: new Date(offlinePkg.syncedAt).toLocaleString(),
                })}
              </p>
            )}
            <div className="pt-3 border-t space-y-2">
              <Label>{t("qr_admission.gate_register_device")}</Label>
              <div className="flex gap-2">
                <Input
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  placeholder={t("qr_admission.gate_device_ph")}
                />
                <Button type="button" variant="outline" onClick={() => void registerDevice()} disabled={!eventId}>
                  {t("qr_admission.gate_register")}
                </Button>
              </div>
              {deviceId && (
                <Button onClick={() => void syncOffline()} disabled={loading} className="w-full">
                  <Upload className="h-4 w-4" /> {t("qr_admission.gate_sync_pending")}
                </Button>
              )}
            </div>
            {syncStatus && <p className="text-sm text-brand-600">{syncStatus}</p>}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScanLine className="h-5 w-5 text-brand-600" />
            {mode === "offline" ? t("qr_admission.gate_offline_admit") : t("qr_admission.gate_verify_code")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void verifyQr(e)} className="space-y-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Hash className="h-3.5 w-3.5 text-brand-600" />
                {t("qr_admission.gate_token_label")}
              </Label>
              <Input
                value={token}
                onChange={(e) => setToken(normalizeTokenInput(e.target.value))}
                placeholder={t("qr_admission.gate_token_ph")}
                inputMode={isFourDigit || token === "" ? "numeric" : "text"}
                autoComplete="one-time-code"
                maxLength={isFourDigit || /^\d*$/.test(token) ? 4 : 256}
                className={
                  isFourDigit
                    ? "font-mono text-2xl tracking-[0.35em] text-center h-14"
                    : undefined
                }
                required
              />
              <p className="text-xs text-slate-500 flex items-start gap-1.5">
                <Keyboard className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                {t("qr_admission.gate_code_hint")}
              </p>
            </div>
            {mode === "online" && (
              <div className="space-y-2">
                <Label>{t("qr_admission.gate_label")}</Label>
                <Input
                  value={gate}
                  onChange={(e) => setGate(e.target.value)}
                  placeholder={t("qr_admission.gate_ph")}
                />
              </div>
            )}
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button
              type="submit"
              className="w-full min-h-[48px]"
              disabled={loading || !eventId || (mode === "offline" && !offlinePkg)}
            >
              <QrCode className="h-4 w-4" />
              {loading
                ? t("qr_admission.gate_verifying")
                : mode === "offline"
                  ? t("qr_admission.gate_validate_offline")
                  : t("qr_admission.gate_verify_checkin")}
            </Button>
            {mode === "offline" && !offlinePkg && eventId && (
              <p className="text-xs text-amber-600 text-center">{t("qr_admission.gate_download_first")}</p>
            )}
          </form>
        </CardContent>
      </Card>

      {result && (
        <AdmissionScanFeedback result={result} statusLabel={statusLabel(result.status, t, result)} />
      )}
    </div>
  );
}
