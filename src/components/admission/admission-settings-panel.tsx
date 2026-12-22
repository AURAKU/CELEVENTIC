"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronDown, Loader2, Save, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLocale } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";
import type { ResolvedAdmissionSettings } from "@/lib/admission/admission-settings";

interface AdmissionSettingsPanelProps {
  eventId: string;
  onSaved?: (settings: ResolvedAdmissionSettings) => void;
  className?: string;
}

type Draft = Partial<ResolvedAdmissionSettings>;

interface ToggleSpec {
  key: keyof ResolvedAdmissionSettings;
  labelKey: string;
  hintKey?: string;
}

const TOGGLE_GROUPS: { titleKey: string; toggles: ToggleSpec[] }[] = [
  {
    titleKey: "qr_admission.set_group_admission",
    toggles: [
      {
        key: "qrAdmissionEnabled",
        labelKey: "qr_admission.set_qr",
        hintKey: "qr_admission.set_qr_hint",
      },
      {
        key: "qrRequiredForEntry",
        labelKey: "qr_admission.set_qr_required",
        hintKey: "qr_admission.set_qr_required_hint",
      },
      {
        key: "manualCodeEnabled",
        labelKey: "qr_admission.set_manual",
        hintKey: "qr_admission.set_manual_hint",
      },
      {
        key: "offlineAdmissionEnabled",
        labelKey: "qr_admission.set_offline",
        hintKey: "qr_admission.set_offline_hint",
      },
    ],
  },
  {
    titleKey: "qr_admission.set_group_pass",
    toggles: [
      { key: "displayPassOnInvitation", labelKey: "qr_admission.set_show_invite" },
      { key: "allowPassDownload", labelKey: "qr_admission.set_download" },
      { key: "allowPassPrint", labelKey: "qr_admission.set_print" },
      { key: "showPartySizeOnPass", labelKey: "qr_admission.set_party" },
      { key: "showTableOnPass", labelKey: "qr_admission.set_table" },
      { key: "showSeatOnPass", labelKey: "qr_admission.set_seat" },
      {
        key: "hideSeatingUntilAdmitted",
        labelKey: "qr_admission.set_hide_seat",
        hintKey: "qr_admission.set_hide_seat_hint",
      },
    ],
  },
  {
    titleKey: "qr_admission.set_group_gate",
    toggles: [
      {
        key: "allowPartialArrival",
        labelKey: "qr_admission.set_partial",
        hintKey: "qr_admission.set_partial_hint",
      },
      { key: "allowSeparateArrival", labelKey: "qr_admission.set_separate" },
      { key: "allowReEntry", labelKey: "qr_admission.set_reentry" },
      {
        key: "requireScannerConfirmation",
        labelKey: "qr_admission.set_confirm",
        hintKey: "qr_admission.set_confirm_hint",
      },
      {
        key: "fastAdmissionMode",
        labelKey: "qr_admission.set_fast",
        hintKey: "qr_admission.set_fast_hint",
      },
      { key: "requireOperatorAuth", labelKey: "qr_admission.set_operator" },
    ],
  },
];

const NUMBER_FIELDS: { key: keyof ResolvedAdmissionSettings; labelKey: string; min: number; max: number }[] = [
  { key: "validityLeadHours", labelKey: "qr_admission.set_open_hours", min: 0, max: 720 },
  { key: "validityTrailHours", labelKey: "qr_admission.set_close_hours", min: 0, max: 720 },
  { key: "offlinePackageTtlMinutes", labelKey: "qr_admission.set_ttl", min: 5, max: 10080 },
  { key: "reEntryWindowMinutes", labelKey: "qr_admission.set_reentry_window", min: 0, max: 1440 },
  { key: "manualCodeAttemptLimit", labelKey: "qr_admission.set_attempts", min: 1, max: 200 },
  { key: "manualCodeAttemptWindowSeconds", labelKey: "qr_admission.set_attempt_window", min: 10, max: 3600 },
];

const KNOWN_SETTINGS_ERRORS: Record<string, string> = {
  "Could not load admission settings": "qr_admission.set_load_fail",
  "Save failed": "qr_admission.set_save_fail",
};

/** Organiser controls for how this event admits guests. */
export function AdmissionSettingsPanel({ eventId, onSaved, className }: AdmissionSettingsPanelProps) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<ResolvedAdmissionSettings | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const localizeKnown = useCallback(
    (value: string) => {
      const key = KNOWN_SETTINGS_ERRORS[value];
      return key ? t(key) : value;
    },
    [t]
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setMessage("");
    setError("");
    fetch(`/api/events/${eventId}/admission-settings`)
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (json.success) {
          setSettings(json.data);
          setDraft({});
        } else {
          setError(localizeKnown(json.error ?? t("qr_admission.set_load_fail")));
        }
      })
      .catch(() => !cancelled && setError(t("qr_admission.set_load_fail")))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [eventId, localizeKnown, t]);

  const value = useCallback(
    <K extends keyof ResolvedAdmissionSettings>(key: K): ResolvedAdmissionSettings[K] | undefined =>
      (draft[key] as ResolvedAdmissionSettings[K] | undefined) ?? settings?.[key],
    [draft, settings]
  );

  const save = useCallback(async () => {
    if (!Object.keys(draft).length) {
      setMessage(t("qr_admission.set_nothing"));
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/events/${eventId}/admission-settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error ?? t("qr_admission.set_save_fail"));
      setSettings(json.data);
      setDraft({});
      onSaved?.(json.data);
      setMessage(
        json.backfilled
          ? t("qr_admission.set_saved_backfill", {
              issued: json.backfilled.issued,
              total: json.backfilled.total,
            })
          : t("qr_admission.set_saved")
      );
    } catch (err) {
      setError(localizeKnown(err instanceof Error ? err.message : t("qr_admission.set_save_fail")));
    } finally {
      setSaving(false);
    }
  }, [draft, eventId, localizeKnown, onSaved, t]);

  const dirty = Object.keys(draft).length > 0;

  return (
    <Card className={cn("border-slate-200", className)}>
      <CardHeader className="pb-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings2 className="h-4 w-4" aria-hidden />
            {t("qr_admission.set_title")}
          </CardTitle>
          <span className="flex items-center gap-2 text-xs text-slate-500">
            {settings?.qrAdmissionEnabled ? t("qr_admission.set_qr_on") : t("qr_admission.set_qr_off")}
            <ChevronDown
              className={cn("h-4 w-4 transition-transform", open && "rotate-180")}
              aria-hidden
            />
          </span>
        </button>
      </CardHeader>

      {open && (
        <CardContent className="space-y-6">
          {loading && (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {t("qr_admission.set_loading")}
            </p>
          )}

          {settings &&
            TOGGLE_GROUPS.map((group) => (
              <fieldset key={group.titleKey} className="space-y-2">
                <legend className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t(group.titleKey)}
                </legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.toggles.map((toggle) => {
                    const label = t(toggle.labelKey);
                    return (
                      <label
                        key={toggle.key}
                        className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5"
                      >
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-slate-800">{label}</span>
                          {toggle.hintKey && (
                            <span className="block text-xs text-slate-500">{t(toggle.hintKey)}</span>
                          )}
                        </span>
                        <Switch
                          checked={Boolean(value(toggle.key))}
                          onCheckedChange={(checked) =>
                            setDraft((d) => ({ ...d, [toggle.key]: checked }))
                          }
                          aria-label={label}
                        />
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}

          {settings && (
            <fieldset className="space-y-3">
              <legend className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {t("qr_admission.set_group_codes")}
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="code-length">{t("qr_admission.set_code_length")}</Label>
                  <Select
                    value={String(value("manualCodeLength") ?? 4)}
                    onValueChange={(v) => setDraft((d) => ({ ...d, manualCodeLength: Number(v) }))}
                  >
                    <SelectTrigger id="code-length">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="4">{t("qr_admission.set_code_4")}</SelectItem>
                      <SelectItem value="6">{t("qr_admission.set_code_6")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="duplicate-policy">{t("qr_admission.set_repeat")}</Label>
                  <Select
                    value={String(value("duplicatePolicy") ?? "BLOCK")}
                    onValueChange={(v) =>
                      setDraft((d) => ({
                        ...d,
                        duplicatePolicy: v as ResolvedAdmissionSettings["duplicatePolicy"],
                      }))
                    }
                  >
                    <SelectTrigger id="duplicate-policy">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BLOCK">{t("qr_admission.set_block")}</SelectItem>
                      <SelectItem value="WARN">{t("qr_admission.set_warn")}</SelectItem>
                      <SelectItem value="ALLOW">{t("qr_admission.set_allow")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-slate-500">{t("qr_admission.set_repeat_hint")}</p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="portal-policy">{t("qr_admission.set_portal")}</Label>
                  <Select
                    value={String(value("portalUnlockPolicy") ?? "ON_FIRST_ADMISSION")}
                    onValueChange={(v) =>
                      setDraft((d) => ({
                        ...d,
                        portalUnlockPolicy: v as ResolvedAdmissionSettings["portalUnlockPolicy"],
                      }))
                    }
                  >
                    <SelectTrigger id="portal-policy">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ON_FIRST_ADMISSION">{t("qr_admission.set_portal_first")}</SelectItem>
                      <SelectItem value="ON_FULL_ADMISSION">{t("qr_admission.set_portal_full")}</SelectItem>
                      <SelectItem value="MANUAL">{t("qr_admission.set_portal_manual")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {NUMBER_FIELDS.map((field) => (
                  <div key={field.key} className="space-y-1.5">
                    <Label htmlFor={`num-${field.key}`}>{t(field.labelKey)}</Label>
                    <Input
                      id={`num-${field.key}`}
                      type="number"
                      min={field.min}
                      max={field.max}
                      value={String(value(field.key) ?? "")}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          [field.key]: e.target.value === "" ? null : Number(e.target.value),
                        }))
                      }
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pass-instructions">{t("qr_admission.set_instructions")}</Label>
                <Input
                  id="pass-instructions"
                  maxLength={500}
                  placeholder={t("qr_admission.set_instructions_ph")}
                  value={String(value("passInstructions") ?? "")}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, passInstructions: e.target.value || null }))
                  }
                />
              </div>
            </fieldset>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          )}
          {message && <p className="text-sm text-emerald-700">{message}</p>}

          <div className="flex items-center gap-2">
            <Button onClick={() => void save()} disabled={saving || !dirty}>
              {saving ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Save className="mr-1.5 h-4 w-4" aria-hidden />
              )}
              {t("qr_admission.set_save")}
            </Button>
            {dirty && (
              <Button variant="ghost" onClick={() => setDraft({})} disabled={saving}>
                {t("qr_admission.set_discard")}
              </Button>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  );
}
