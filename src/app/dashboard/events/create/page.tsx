"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { FormDraftStatusBar } from "@/components/forms/form-draft-status-bar";
import { isBlankFormDraft, useFormDraft } from "@/hooks/use-form-draft";
import { EVENT_TYPES } from "@/lib/constants";
import { coupleNamesLegacyAlias, resolveCoupleName } from "@/lib/blueprints";
import { ArrowLeft, ArrowRight, Check, Heart, Flower2, Cake, Presentation, Music, Tent, Building2, Church, GraduationCap, PartyPopper, Sparkles, Rocket } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  localizeCreateHostLabel,
  localizeEventTypeLabel,
} from "@/lib/guest-search/guest-ops-i18n";

const INITIAL_FORM = {
  eventType: "",
  title: "",
  /** Canonical couple / host name (wedding: "Couple Name"). */
  hostName: "",
  description: "",
  startDate: "",
  endDate: "",
  venueName: "",
  city: "",
  landmark: "",
  announceOnBillboard: false,
  mapsLink: "",
  contactPhone: "",
  dressCode: "",
  expectedGuests: "",
  pricingType: "FREE",
  packageId: "",
  themeId: "",
  ceremonyType: "",
  deceasedName: "",
  conferenceTitle: "",
};

type CreateEventForm = typeof INITIAL_FORM;
type CreateEventDraft = CreateEventForm & { step: number };

const TYPE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  WEDDING: Heart,
  FUNERAL: Flower2,
  BIRTHDAY: Cake,
  CONFERENCE: Presentation,
  CONCERT: Music,
  FESTIVAL: Tent,
  CORPORATE_EVENT: Building2,
  CHURCH_PROGRAM: Church,
  SCHOOL_EVENT: GraduationCap,
  PRODUCT_LAUNCH: Rocket,
  PRIVATE_EVENT: PartyPopper,
  CUSTOM: Sparkles,
};

const EVENT_TYPE_VALUES = new Set(EVENT_TYPES.map((item) => item.value));

const STEPS = ["Event Type", "Details", "Date & Venue", "Package & Theme", "Review"];
const STEP_KEYS = [
  "dashboard.create_step_type",
  "dashboard.create_step_details",
  "dashboard.create_step_venue",
  "dashboard.create_step_package",
  "dashboard.create_step_review",
] as const;

interface PackageOption { id: string; name: string; slug: string; price: string | number }
interface ThemeOption { id: string; name: string; slug: string; category: string }
interface BlueprintPreview {
  label: string;
  terminology: Record<string, string>;
  starterFeatures: string[];
  premiumFeatures: string[];
}

export default function CreateEventPage() {
  const { t } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status: sessionStatus } = useSession();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [packages, setPackages] = useState<PackageOption[]>([]);
  const [themes, setThemes] = useState<ThemeOption[]>([]);
  const [blueprint, setBlueprint] = useState<BlueprintPreview | null>(null);
  const [form, setForm] = useState<CreateEventForm>(INITIAL_FORM);

  const draftValue = useMemo(
    (): CreateEventDraft => ({ ...form, step }),
    [form, step]
  );

  const draft = useFormDraft<CreateEventDraft>({
    formId: "dashboard-event-create",
    userId: session?.user?.id,
    value: draftValue,
    enabled: sessionStatus !== "loading",
    debounceMs: 400,
    isEmpty: (v) => isBlankFormDraft(v, ["pricingType", "step"]),
    onRestore: (saved) => {
      const { step: savedStep, coupleNames: legacyCoupleNames, ...rest } = saved as CreateEventDraft & {
        coupleNames?: string;
      };
      const hostName = resolveCoupleName({
        hostName: rest.hostName,
        coupleNames: legacyCoupleNames,
      });
      const fromQuery = searchParams.get("eventType") || searchParams.get("type");
      const queryType =
        fromQuery && EVENT_TYPE_VALUES.has(fromQuery as (typeof EVENT_TYPES)[number]["value"])
          ? fromQuery
          : "";
      setForm({
        ...INITIAL_FORM,
        ...rest,
        hostName,
        announceOnBillboard: rest.announceOnBillboard === true,
        city: typeof rest.city === "string" ? rest.city : "",
        ...(queryType ? { eventType: queryType } : {}),
      });
      if (typeof savedStep === "number" && savedStep >= 0 && savedStep < STEPS.length) {
        setStep(savedStep);
      }
    },
  });

  const loadOptions = useCallback(async (eventType: string) => {
    const res = await fetch(`/api/events/options?eventType=${eventType}`);
    const d = await res.json();
    if (d.success) {
      setPackages(d.data.packages);
      setThemes(d.data.themes);
      setBlueprint(d.data.blueprint);
    }
  }, []);

  useEffect(() => {
    if (form.eventType) loadOptions(form.eventType);
  }, [form.eventType, loadOptions]);

  useEffect(() => {
    const fromQuery = searchParams.get("eventType") || searchParams.get("type");
    if (!fromQuery || !EVENT_TYPE_VALUES.has(fromQuery as (typeof EVENT_TYPES)[number]["value"])) {
      return;
    }
    setForm((prev) => (prev.eventType ? prev : { ...prev, eventType: fromQuery }));
  }, [searchParams]);

  function update(field: Exclude<keyof CreateEventForm, "announceOnBillboard">, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleClearDraft() {
    draft.clearDraft();
    setForm(INITIAL_FORM);
    setStep(0);
    setError("");
  }

  function validateStep(current: number): string | null {
    if (current === 0 && !form.eventType) return t("dashboard.create_err_type");
    if (current === 1) {
      if (!form.title.trim()) return t("dashboard.create_err_title");
      if (!form.hostName.trim()) {
        return t("dashboard.create_err_host", {
          host: localizeCreateHostLabel(blueprint?.terminology?.host ?? "Host", t),
        });
      }
    }
    if (current === 2 && !form.startDate) return t("dashboard.create_err_start");
    return null;
  }

  function goNext() {
    const err = validateStep(step);
    if (err) { setError(err); return; }
    setError("");
    setStep(step + 1);
  }

  async function handleSubmit() {
    const err = validateStep(0) || validateStep(1) || validateStep(2);
    if (err) { setError(err); return; }

    setLoading(true);
    setError("");

    const selectedPackage = packages.find((p) => p.id === form.packageId);
    const selectedPrice = Number(selectedPackage?.price ?? 0);
    const role = session?.user?.role;
    const adminBypass = role === "ADMIN" || role === "SUPER_ADMIN";
    if (selectedPackage && selectedPrice > 0 && !adminBypass) {
      setError(t("dashboard.create_err_paid_package"));
      setLoading(false);
      return;
    }

    const hostName = form.hostName.trim();
    const typeSpecific: Record<string, string> = {};
    // Legacy alias: older workspace configs expected typeSpecific.coupleNames
    if (form.eventType === "WEDDING" && hostName) {
      typeSpecific.coupleNames = coupleNamesLegacyAlias(hostName);
    }
    if (form.ceremonyType) typeSpecific.ceremonyType = form.ceremonyType;
    if (form.deceasedName) typeSpecific.deceasedName = form.deceasedName;
    if (form.conferenceTitle) typeSpecific.conferenceTitle = form.conferenceTitle;

    const payload = {
      title: form.title.trim(),
      eventType: form.eventType,
      hostName,
      description: form.description || undefined,
      startDate: form.startDate,
      endDate: form.endDate || undefined,
      venueName: form.venueName || undefined,
      city: form.city.trim() || undefined,
      landmark: form.landmark || undefined,
      isPublic: form.announceOnBillboard,
      mapsLink: form.mapsLink || undefined,
      contactPhone: form.contactPhone || undefined,
      dressCode: form.dressCode || undefined,
      expectedGuests: form.expectedGuests ? parseInt(form.expectedGuests) : undefined,
      pricingType: form.pricingType,
      packageId: form.packageId || undefined,
      themeId: form.themeId || undefined,
      typeSpecific: Object.keys(typeSpecific).length ? typeSpecific : undefined,
    };

    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (res.ok) {
      draft.clearDraft();
      const { setActiveEventId } = await import("@/hooks/use-event-workspace");
      setActiveEventId(data.data.id);
      router.push(`/dashboard/events/${data.data.id}`);
    } else {
      setError(data.error || t("dashboard.create_err_failed"));
      setLoading(false);
    }
  }

  const progress = ((step + 1) / STEPS.length) * 100;
  const hostLabel = localizeCreateHostLabel(blueprint?.terminology?.host ?? "Host", t);
  const eventKind = blueprint?.label
    ? localizeEventTypeLabel(form.eventType, blueprint.label, t).toLowerCase()
    : t("dashboard.events_type_custom").toLowerCase();

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild className="text-[#0B8A83] hover:text-[#0B6E68]">
          <Link href="/dashboard/events" aria-label={t("dashboard.create_back")}><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0B8A83]">Celeventic</p>
          <h1 className="page-heading mt-1">{t("dashboard.create_title")}</h1>
          <p className="page-subtitle">{t("dashboard.create_step_of", { n: step + 1, total: STEPS.length, name: t(STEP_KEYS[step]!) })}</p>
        </div>
      </div>

      <Progress value={progress} className="h-2" />

      <FormDraftStatusBar
        status={draft.status}
        hasDraft={draft.hasDraft}
        wasRestored={draft.wasRestored}
        lastSavedAt={draft.lastSavedAt}
        onClear={handleClearDraft}
      />

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-600">{error}</div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t(STEP_KEYS[step]!)}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {step === 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {EVENT_TYPES.map((item) => {
                const Icon = TYPE_ICONS[item.value] ?? Sparkles;
                const selected = form.eventType === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => update("eventType", item.value)}
                    className={`text-left p-4 rounded-xl border-2 transition-all min-h-[72px] touch-manipulation ${
                      selected ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-brand-300 bg-white"
                    }`}
                  >
                    <Icon className={`h-5 w-5 mb-2 ${selected ? "text-brand-700" : "text-slate-600"}`} />
                    <p className="font-semibold text-sm text-slate-900">{localizeEventTypeLabel(item.value, item.label, t)}</p>
                  </button>
                );
              })}
            </div>
          )}

          {step === 1 && (
            <>
              {blueprint && (
                <Badge variant="outline" className="mb-2">{t("dashboard.create_workspace_badge", { label: localizeEventTypeLabel(form.eventType, blueprint.label, t) })}</Badge>
              )}
              <div className="space-y-2">
                <Label>{t("dashboard.create_event_title")}</Label>
                <Input value={form.title} onChange={(e) => update("title", e.target.value)} placeholder={t("dashboard.create_title_ph")} />
              </div>
              {/* Single canonical couple/host field, do not reintroduce coupleNames input */}
              <div className="space-y-2">
                <Label htmlFor="create-event-host-name">{t("dashboard.create_host_name", { host: hostLabel })}</Label>
                <Input
                  id="create-event-host-name"
                  name="hostName"
                  autoComplete="name"
                  value={form.hostName}
                  onChange={(e) => update("hostName", e.target.value)}
                  placeholder={form.eventType === "WEDDING" ? "Ama & Kofi" : undefined}
                />
              </div>

              {form.eventType === "WEDDING" && (
                <div className="space-y-2">
                  <Label htmlFor="create-event-ceremony-type">{t("dashboard.create_ceremony")}</Label>
                  <Input
                    id="create-event-ceremony-type"
                    value={form.ceremonyType}
                    onChange={(e) => update("ceremonyType", e.target.value)}
                    placeholder={t("dashboard.create_ceremony_ph")}
                  />
                </div>
              )}

              {form.eventType === "FUNERAL" && (
                <div className="space-y-2">
                  <Label>{t("dashboard.create_deceased")}</Label>
                  <Input value={form.deceasedName} onChange={(e) => update("deceasedName", e.target.value)} />
                </div>
              )}

              {form.eventType === "CONFERENCE" && (
                <div className="space-y-2">
                  <Label>{t("dashboard.create_conference")}</Label>
                  <Input value={form.conferenceTitle} onChange={(e) => update("conferenceTitle", e.target.value)} />
                </div>
              )}

              <div className="space-y-2">
                <Label>{t("dashboard.create_description")}</Label>
                <Textarea value={form.description} onChange={(e) => update("description", e.target.value)} rows={3} />
                <p className="text-xs text-slate-500">{t("dashboard.create_billboard_hint")}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{t("dashboard.create_announce")}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {t("dashboard.create_announce_lede")}
                    </p>
                  </div>
                  <Switch
                    checked={form.announceOnBillboard}
                    onCheckedChange={(next) => setForm((prev) => ({ ...prev, announceOnBillboard: next }))}
                    aria-label={t("dashboard.create_announce")}
                  />
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("dashboard.create_start")}</Label>
                  <Input type="datetime-local" value={form.startDate} onChange={(e) => update("startDate", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>{t("dashboard.create_end")}</Label>
                  <Input type="datetime-local" value={form.endDate} onChange={(e) => update("endDate", e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t("dashboard.create_venue")}</Label>
                <Input value={form.venueName} onChange={(e) => update("venueName", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>{t("dashboard.create_city")}</Label>
                <Input value={form.city} onChange={(e) => update("city", e.target.value)} placeholder="Accra" />
              </div>
              <div className="space-y-2">
                <Label>{t("dashboard.create_expected")}</Label>
                <Input type="number" value={form.expectedGuests} onChange={(e) => update("expectedGuests", e.target.value)} />
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <p className="text-sm text-slate-500">
                {t("dashboard.create_packages_lede", { kind: eventKind })}
              </p>
              <div className="space-y-2">
                <Label>{t("dashboard.create_package")}</Label>
                <Select value={form.packageId} onValueChange={(v) => update("packageId", v)}>
                  <SelectTrigger><SelectValue placeholder={t("dashboard.create_select_package")} /></SelectTrigger>
                  <SelectContent>
                    {packages.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} {Number(p.price) === 0 ? t("dashboard.create_free") : `(₵${p.price})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("dashboard.create_theme", { n: themes.length, kind: eventKind })}</Label>
                <Select value={form.themeId} onValueChange={(v) => update("themeId", v)}>
                  <SelectTrigger><SelectValue placeholder={t("dashboard.create_select_theme")} /></SelectTrigger>
                  <SelectContent>
                    {themes.map((theme) => (
                      <SelectItem key={theme.id} value={theme.id}>{theme.name}, {theme.category}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {step === 4 && (
            <div className="space-y-3 text-sm">
              {Object.entries({
                [t("dashboard.create_review_type")]: localizeEventTypeLabel(form.eventType, form.eventType, t),
                [t("dashboard.create_review_title")]: form.title,
                [hostLabel]: form.hostName,
                [t("dashboard.create_review_start")]: form.startDate,
                [t("dashboard.create_review_venue")]: form.venueName || t("dashboard.create_tbd"),
                [t("dashboard.create_review_city")]: form.city || t("dashboard.create_tbd"),
                [t("dashboard.create_review_billboard")]: form.announceOnBillboard ? t("dashboard.create_announced") : t("dashboard.create_private"),
                [t("dashboard.create_review_package")]: packages.find((p) => p.id === form.packageId)?.name ?? t("dashboard.create_starter"),
              }).map(([key, val]) => (
                <div key={key} className="flex justify-between py-2 border-b">
                  <span className="text-slate-600">{key}</span>
                  <span className="font-medium">{val}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3">
        <Button variant="outline" className="w-full sm:w-auto" onClick={() => setStep(step - 1)} disabled={step === 0}>
          <ArrowLeft className="h-4 w-4" /> {t("common.back")}
        </Button>
        {step < STEPS.length - 1 ? (
          <Button className="w-full sm:w-auto" onClick={goNext}>
            {t("common.next")} <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button className="w-full sm:w-auto" onClick={handleSubmit} disabled={loading}>
            <Check className="h-4 w-4" /> {loading ? t("dashboard.create_creating") : t("dashboard.create_submit")}
          </Button>
        )}
      </div>
    </div>
  );
}
