"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatAllowanceCopy,
  PLACE_CARD_PRESETS,
  resolvePlaceCardConfig,
  type PlaceCardConfig,
} from "@/lib/invitation-features/place-card";
import {
  localizePlaceCardAllowance,
  localizePlaceCardPresetLabel,
} from "@/lib/invitation-features/place-card-i18n";
import { useLocale } from "@/components/i18n/locale-provider";

/**
 * Organiser controls for the Personalised Place Card.
 *
 * Writes a single `PLACE_CARD` override through the shared feature-layer API,
 * so the change reaches every already-published copy of the invitation on the
 * next guest view, no re-publish, no per-template work.
 */

interface PlaceCardEditorPanelProps {
  invitationId: string;
  /** Party allowance, used only to preview the allowance line. */
  partySize?: number;
  onSaved?: () => void;
  className?: string;
}

const RECIPIENT_TYPES: { value: PlaceCardConfig["recipientType"]; labelKey: string }[] = [
  { value: "individual", labelKey: "invite.place_editor_individual" },
  { value: "couple", labelKey: "invite.place_preset_couple" },
  { value: "plus_one", labelKey: "invite.place_editor_plus_one" },
  { value: "family", labelKey: "invite.place_preset_family" },
  { value: "household", labelKey: "invite.place_editor_household" },
  { value: "organisation", labelKey: "invite.place_preset_organisation" },
  { value: "reserved_table", labelKey: "invite.place_preset_table" },
  { value: "custom", labelKey: "invite.place_editor_custom" },
];

export function PlaceCardEditorPanel({
  invitationId,
  partySize = 2,
  onSaved,
  className,
}: PlaceCardEditorPanelProps) {
  const { t } = useLocale();
  const [config, setConfig] = useState<PlaceCardConfig>(() => resolvePlaceCardConfig(null));
  const [featureEnabled, setFeatureEnabled] = useState(true);
  const [order, setOrder] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/invitations/${invitationId}/features`);
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) throw new Error(json.error ?? t("invite.place_editor_load_error"));
        const feature = (json.data as { key: string; enabled: boolean; order: number; config: unknown }[]).find(
          (f) => f.key === "PLACE_CARD"
        );
        setConfig(resolvePlaceCardConfig(feature?.config));
        setFeatureEnabled(feature?.enabled ?? true);
        setOrder(feature?.order ?? null);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : t("invite.place_editor_load_error"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [invitationId, t]);

  const set = useCallback(<K extends keyof PlaceCardConfig>(key: K, value: PlaceCardConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setMessage("");
  }, []);

  const applyPreset = useCallback((presetId: string) => {
    setConfig((prev) => resolvePlaceCardConfig({ ...prev, preset: presetId }, presetId));
    setMessage("");
  }, []);

  const allowancePreview = useMemo(
    () =>
      localizePlaceCardAllowance(
        formatAllowanceCopy(config.allowanceDisplayWording, partySize, {
          assigned: true,
        }),
        t
      ),
    [config.allowanceDisplayWording, partySize, t]
  );

  const save = useCallback(async () => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/invitations/${invitationId}/features`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          featureKey: "PLACE_CARD",
          enabled: featureEnabled,
          ...(order != null ? { order } : {}),
          config: config as unknown as Record<string, unknown>,
          reason: "Place card updated from the invitation workspace",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? t("invite.place_editor_save_error"));
      setMessage(t("invite.place_editor_saved"));
      onSaved?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("invite.place_editor_save_error"));
    } finally {
      setSaving(false);
    }
  }, [config, featureEnabled, invitationId, onSaved, order, t]);

  if (loading) {
    return (
      <Card className={className}>
        <CardContent className="flex items-center gap-2 p-6 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t("invite.place_editor_loading")}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-brand-600" aria-hidden />
          {t("invite.place_editor_title")}
        </CardTitle>
        <p className="text-xs text-slate-500">{t("invite.place_editor_lede")}</p>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-slate-800">{t("invite.place_editor_show")}</p>
            <p className="text-xs text-slate-500">{t("invite.place_editor_hide_hint")}</p>
          </div>
          <Switch
            checked={featureEnabled && config.enabled}
            onCheckedChange={(v) => {
              setFeatureEnabled(v);
              set("enabled", v);
            }}
            aria-label={t("invite.place_editor_show")}
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">{t("invite.place_editor_presets")}</Label>
          <div className="flex flex-wrap gap-2">
            {Object.keys(PLACE_CARD_PRESETS).map((id) => (
              <Button
                key={id}
                type="button"
                size="sm"
                variant={config.preset === id ? "default" : "outline"}
                onClick={() => applyPreset(id)}
              >
                {localizePlaceCardPresetLabel(id, t)}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("invite.place_editor_heading")}>
            <Input value={config.heading} onChange={(e) => set("heading", e.target.value)} />
          </Field>
          <Field label={t("invite.place_editor_salutation")}>
            <Input
              value={config.salutation}
              onChange={(e) => set("salutation", e.target.value)}
              placeholder={t("invite.place_salutation_dear")}
            />
          </Field>

          <Field label={t("invite.place_editor_who")}>
            <Select
              value={config.recipientDisplay}
              onValueChange={(v) => set("recipientDisplay", v as PlaceCardConfig["recipientDisplay"])}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="name">{t("invite.place_editor_guest_name")}</SelectItem>
                <SelectItem value="group">{t("invite.place_editor_group_name")}</SelectItem>
                <SelectItem value="both">{t("invite.place_editor_both")}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label={t("invite.place_editor_recipient_type")}>
            <Select
              value={config.recipientType}
              onValueChange={(v) => set("recipientType", v as PlaceCardConfig["recipientType"])}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {RECIPIENT_TYPES.map((item) => (
                  <SelectItem key={item.value} value={item.value}>{t(item.labelKey)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label={t("invite.place_editor_group_name")} hint={t("invite.place_editor_group_hint")}>
            <Input
              value={config.groupName}
              onChange={(e) => set("groupName", e.target.value)}
              placeholder={t("invite.place_editor_group_placeholder")}
            />
          </Field>
          <Field label={t("invite.place_editor_monogram")} hint={t("invite.place_editor_monogram_hint")}>
            <Input
              value={config.monogram}
              maxLength={4}
              onChange={(e) => set("monogram", e.target.value.toUpperCase())}
            />
          </Field>

          <Field label={t("invite.place_editor_theme")}>
            <Select value={config.theme} onValueChange={(v) => set("theme", v as PlaceCardConfig["theme"])}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="inherit">{t("invite.place_editor_inherit")}</SelectItem>
                <SelectItem value="classic">{t("invite.place_preset_classic")}</SelectItem>
                <SelectItem value="elegant">{t("invite.place_editor_elegant")}</SelectItem>
                <SelectItem value="modern">{t("invite.place_editor_modern")}</SelectItem>
                <SelectItem value="festive">{t("invite.place_editor_festive")}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label={t("invite.place_editor_frame")}>
            <Select
              value={config.frameStyle}
              onValueChange={(v) => set("frameStyle", v as PlaceCardConfig["frameStyle"])}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("invite.place_editor_none")}</SelectItem>
                <SelectItem value="line">{t("invite.place_editor_hairline")}</SelectItem>
                <SelectItem value="ornate">{t("invite.place_editor_ornate")}</SelectItem>
                <SelectItem value="soft">{t("invite.place_editor_soft")}</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field label={t("invite.place_editor_animation")}>
            <Select
              value={config.animation}
              onValueChange={(v) => set("animation", v as PlaceCardConfig["animation"])}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("invite.place_editor_none")}</SelectItem>
                <SelectItem value="fade">{t("invite.place_editor_fade")}</SelectItem>
                <SelectItem value="shimmer">{t("invite.place_editor_shimmer")}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label={t("invite.place_editor_visibility")}>
            <Select
              value={config.visibility}
              onValueChange={(v) => set("visibility", v as PlaceCardConfig["visibility"])}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="when_assigned">{t("invite.place_editor_when_assigned")}</SelectItem>
                <SelectItem value="always">{t("invite.place_editor_always")}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>

        <Field
          label={t("invite.place_editor_allowance")}
          hint={t("invite.place_editor_allowance_hint", { n: "{n}", preview: allowancePreview })}
        >
          <Input
            value={config.allowanceDisplayWording}
            onChange={(e) => set("allowanceDisplayWording", e.target.value)}
          />
        </Field>

        <Field label={t("invite.place_editor_wording")} hint={t("invite.place_editor_wording_hint")}>
          <Textarea
            rows={2}
            value={config.wording}
            onChange={(e) => set("wording", e.target.value)}
          />
        </Field>

        <Field label={t("invite.place_editor_support")} hint={t("invite.place_editor_support_hint")}>
          <Textarea
            rows={2}
            value={config.supportingMessage}
            onChange={(e) => set("supportingMessage", e.target.value)}
          />
        </Field>

        <Field label={t("invite.place_editor_order")} hint={t("invite.place_editor_order_hint")}>
          <Input
            type="number"
            min={0}
            max={9999}
            value={order ?? ""}
            onChange={(e) => setOrder(e.target.value === "" ? null : Number(e.target.value))}
          />
        </Field>

        {error && (
          <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}
        {message && <p className="text-sm text-emerald-700">{message}</p>}

        <Button onClick={() => void save()} disabled={saving} className="w-full sm:w-auto">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
          {t("invite.place_editor_save")}
        </Button>
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}
