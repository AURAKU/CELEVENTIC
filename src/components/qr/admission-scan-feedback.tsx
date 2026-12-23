"use client";

import { motion } from "framer-motion";
import { CheckCircle2, XCircle, AlertTriangle, PartyPopper, MapPin, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";

export type AdmissionFeedbackStatus =
  | "valid"
  | "invalid"
  | "expired"
  | "already_checked_in"
  | "not_found"
  | "wrong_event"
  | "wrong_pass"
  | "revoked"
  | "refunded"
  | "cancelled";

export interface AdmissionFeedbackResult {
  status: AdmissionFeedbackStatus;
  guest?: { id?: string; name: string } | null;
  ticket?: { name: string } | null;
  event?: { title: string } | null;
  selectedEventTitle?: string | null;
  qrType?: string;
  serial?: string | null;
  admittedAt?: string | null;
  offline?: boolean;
  feedback?: string | null;
}

interface AdmissionScanFeedbackProps {
  result: AdmissionFeedbackResult;
  statusLabel: string;
  resetting?: boolean;
  onResetGuest?: (guestId: string) => void;
  /** When true, show as a blocking organiser prompt overlay. */
  asPrompt?: boolean;
  onDismissPrompt?: () => void;
}

type Translate = (key: string, params?: Record<string, string | number>) => string;

function styles(status: AdmissionFeedbackStatus) {
  if (status === "valid") return "border-emerald-300 bg-gradient-to-b from-emerald-50 to-white";
  if (status === "already_checked_in") return "border-amber-300 bg-gradient-to-b from-amber-50 to-white";
  if (status === "wrong_event" || status === "wrong_pass") {
    return "border-rose-300 bg-gradient-to-b from-rose-50 to-white";
  }
  return "border-red-200 bg-gradient-to-b from-red-50 to-white";
}

function promptTitle(status: AdmissionFeedbackStatus, t: Translate): string {
  switch (status) {
    case "valid":
      return t("qr_admission.gate_guest_admitted");
    case "already_checked_in":
      return t("qr_admission.gate_already");
    case "wrong_event":
      return t("qr_admission.fb_wrong_event_title");
    case "wrong_pass":
      return t("qr_admission.gate_wrong_pass");
    case "expired":
      return t("qr_admission.gate_expired");
    case "not_found":
      return t("qr_admission.fb_pass_not_found");
    case "revoked":
    case "cancelled":
    case "refunded":
      return t("qr_admission.prompt_denied");
    default:
      return t("qr_admission.fb_scan_failed");
  }
}

function dateLocale(locale: string) {
  if (locale === "fr") return "fr-FR";
  if (locale === "zh") return "zh-CN";
  return "en-GB";
}

function FeedbackBody({
  result,
  statusLabel,
  resetting,
  onResetGuest,
}: Omit<AdmissionScanFeedbackProps, "asPrompt" | "onDismissPrompt">) {
  const { t, locale } = useLocale();
  const name = result.guest?.name ?? result.ticket?.name;
  const isWelcome = result.status === "valid";
  const isWrongEvent = result.status === "wrong_event";
  const isWrongPass = result.status === "wrong_pass";

  return (
    <CardContent className="p-6 text-center space-y-3">
      {isWelcome ? (
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 18 }}
          className="space-y-3"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <PartyPopper className="h-8 w-8" />
          </div>
          <p className="text-xs uppercase tracking-[0.28em] text-emerald-700/80 font-semibold">
            {t("qr_admission.fb_notified")}
          </p>
          <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
            {name ? t("qr_admission.fb_welcome_named", { name }) : t("qr_admission.gate_guest_admitted")}
          </h3>
          <p className="text-sm font-medium text-emerald-800">{t("qr_admission.fb_recorded")}</p>
          {result.event?.title && (
            <p className="text-sm text-slate-600 flex items-center justify-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              {t("qr_admission.fb_admitted_to")} <span className="font-semibold text-slate-800">{result.event.title}</span>
            </p>
          )}
          <Badge variant="success" className="text-sm px-4 py-1">
            {statusLabel}
          </Badge>
          {result.serial ? (
            <p className="font-mono text-sm text-slate-700">{t("qr_admission.fb_ticket", { serial: result.serial })}</p>
          ) : null}
          {result.feedback && (
            <p className="text-sm text-emerald-900/80 bg-emerald-100/70 rounded-xl px-4 py-3 leading-relaxed">
              {result.feedback}
            </p>
          )}
        </motion.div>
      ) : (
        <>
          {result.status === "already_checked_in" ? (
            <AlertTriangle className="h-12 w-12 text-amber-600 mx-auto" />
          ) : isWrongEvent || isWrongPass ? (
            <XCircle className="h-12 w-12 text-rose-500 mx-auto" />
          ) : result.status === "valid" ? (
            <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto" />
          ) : (
            <XCircle className="h-12 w-12 text-red-500 mx-auto" />
          )}

          <p className="text-xs uppercase tracking-[0.22em] font-semibold text-slate-500">
            {t("qr_admission.fb_alert")}
          </p>
          <h3 className="text-2xl font-bold text-slate-900">{promptTitle(result.status, t)}</h3>

          <Badge
            variant={
              result.status === "already_checked_in"
                ? "warning"
                : result.status === "valid"
                  ? "success"
                  : "destructive"
            }
            className="text-base px-4 py-1"
          >
            {statusLabel}
          </Badge>

          {name && <p className="text-lg font-semibold text-slate-900">{name}</p>}
          {result.serial ? <p className="font-mono text-sm text-slate-700">{t("qr_admission.fb_ticket", { serial: result.serial })}</p> : null}

          {result.status === "already_checked_in" && (
            <p className="text-sm font-medium text-amber-900 bg-amber-100/80 rounded-xl px-4 py-3">
              {t("qr_admission.fb_already_used")}
            </p>
          )}

          {isWrongEvent && (
            <div className="rounded-xl border border-rose-200 bg-white/80 px-4 py-3 text-left space-y-1.5">
              <p className="text-sm font-semibold text-rose-900">{t("qr_admission.fb_wrong_gate")}</p>
              {result.event?.title && (
                <p className="text-sm text-slate-700">
                  {t("qr_admission.fb_belongs")} <span className="font-medium">{result.event.title}</span>
                </p>
              )}
              {result.selectedEventTitle && (
                <p className="text-sm text-slate-700">
                  {t("qr_admission.fb_gate_set")} <span className="font-medium">{result.selectedEventTitle}</span>
                </p>
              )}
              <p className="text-xs text-slate-500 pt-1">
                {t("qr_admission.fb_ask_pass")}
              </p>
            </div>
          )}

          {isWrongPass && result.qrType !== "ticket" && (
            <div className="rounded-xl border border-rose-200 bg-white/80 px-4 py-3 text-left space-y-1">
              <p className="text-sm font-semibold text-rose-900">{t("qr_admission.gate_wrong_pass")}</p>
              <p className="text-sm text-slate-600">
                {t("qr_admission.fb_invite_qr")}
              </p>
            </div>
          )}

          {result.feedback && !isWrongEvent && result.status !== "already_checked_in" && (
            <p
              className={cn(
                "text-sm rounded-xl px-4 py-3 leading-relaxed",
                "text-slate-700 bg-white/70 border border-slate-100"
              )}
            >
              {result.feedback}
            </p>
          )}
          {isWrongEvent && result.feedback && (
            <p className="text-sm text-rose-900/90 bg-rose-100/70 rounded-xl px-4 py-3 leading-relaxed">
              {result.feedback}
            </p>
          )}

          {result.status === "already_checked_in" && result.admittedAt && (
            <p className="text-xs text-amber-800">
              {t("qr_admission.fb_first", {
                when: new Date(result.admittedAt).toLocaleString(dateLocale(locale)),
              })}
            </p>
          )}
        </>
      )}

      {result.offline && (
        <p className="text-xs text-slate-500">{t("qr_admission.fb_offline_sync")}</p>
      )}

      {result.guest?.id &&
        (result.status === "valid" || result.status === "already_checked_in") &&
        onResetGuest && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={resetting}
            className="gap-1.5 mt-1"
            onClick={() => onResetGuest(result.guest!.id!)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t("qr_admission.fb_reset")}
          </Button>
        )}
    </CardContent>
  );
}

export function AdmissionScanFeedback({
  result,
  statusLabel,
  resetting,
  onResetGuest,
  asPrompt = false,
  onDismissPrompt,
}: AdmissionScanFeedbackProps) {
  const { t } = useLocale();
  const card = (
    <Card className={cn("border-2 overflow-hidden shadow-sm", styles(result.status), asPrompt && "max-w-lg w-full")}>
      <FeedbackBody
        result={result}
        statusLabel={statusLabel}
        resetting={resetting}
        onResetGuest={onResetGuest}
      />
      {asPrompt && onDismissPrompt && (
        <div className="px-6 pb-5">
          <Button className="w-full" onClick={onDismissPrompt}>
            {result.status === "valid" ? t("qr_admission.prompt_next") : t("qr_admission.prompt_dismiss")}
          </Button>
        </div>
      )}
    </Card>
  );

  if (!asPrompt) return card;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/55 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={promptTitle(result.status, t)}
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismissPrompt?.();
      }}
    >
      {card}
    </div>
  );
}
