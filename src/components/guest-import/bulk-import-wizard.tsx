"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Tags,
  Upload,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { PartyAllowanceField } from "@/components/guest-search/party-allowance-field";
import { cn } from "@/lib/utils";
import { TEMPLATE_COLUMN_GUIDE } from "@/lib/guest-import/template";
import { ColumnMappingPanel } from "./column-mapping-panel";
import { ImportPreviewTable } from "./import-preview-table";
import { requestJson } from "./request";
import type { BatchProgress, ColumnSuggestionView, ImportBatchView } from "./types";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeTemplateGuide } from "@/lib/guest-search/guest-ops-i18n";

/**
 * Bulk Guest Import wizard.
 *
 * Four honest steps, paste or upload, match columns, review, generate, with
 * the review step doing the heavy lifting. The organiser can always see what
 * *will* happen before it does, and nothing guest-facing exists until they
 * press the confirm button on step three.
 */

type Step = "source" | "map" | "review" | "generate";

const POLL_INTERVAL_FAST_MS = 800;
const POLL_INTERVAL_MS = 1500;
const POLL_ERROR_BACKOFF_MS = 2500;
/** Give up polling after this many failures in a row and say so. */
const MAX_POLL_ERRORS = 5;

interface Props {
  eventId: string;
  eventTitle?: string;
}

interface ImportSettings {
  defaultPartySize: number;
  issueEntryPass: boolean;
  enablePlaceCard: boolean;
  applySeating: boolean;
  seatingPlanId: string | null;
  normalizeGhanaPhones: boolean;
  publishImmediately: boolean;
  duplicatePolicy: "REVIEW" | "SKIP" | "CREATE_ANYWAY";
  defaultTagIds: string[];
  message: string;
}

interface TagOption {
  id: string;
  label: string;
}

interface SeatingPlanOption {
  id: string;
  label: string;
  planType?: string;
}

const DEFAULT_SETTINGS: ImportSettings = {
  defaultPartySize: 1,
  issueEntryPass: true,
  enablePlaceCard: true,
  applySeating: false,
  seatingPlanId: null,
  normalizeGhanaPhones: true,
  publishImmediately: true,
  duplicatePolicy: "REVIEW",
  defaultTagIds: [],
  message: "",
};

export function BulkImportWizard({ eventId, eventTitle }: Props) {
  const { t } = useLocale();
  const [step, setStep] = useState<Step>("source");
  const [pasted, setPasted] = useState("");
  const [settings, setSettings] = useState<ImportSettings>(DEFAULT_SETTINGS);
  const [batch, setBatch] = useState<ImportBatchView | null>(null);
  const [suggestions, setSuggestions] = useState<ColumnSuggestionView[]>([]);
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tags, setTags] = useState<TagOption[]>([]);
  const [seatingPlans, setSeatingPlans] = useState<SeatingPlanOption[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  const optionsPayload = useCallback(
    () => ({
      defaultPartySize: settings.defaultPartySize,
      issueEntryPass: settings.issueEntryPass,
      enablePlaceCard: settings.enablePlaceCard,
      applySeating: settings.applySeating,
      seatingPlanId: settings.applySeating ? settings.seatingPlanId : null,
      normalizeGhanaPhones: settings.normalizeGhanaPhones,
      publishImmediately: settings.publishImmediately,
      duplicatePolicy: settings.duplicatePolicy,
      defaultTagIds: settings.defaultTagIds,
      message: settings.message.trim() || null,
    }),
    [settings]
  );

  useEffect(() => {
    let cancelled = false;
    async function loadHelpers() {
      const [tagResult, seatingResult] = await Promise.all([
        requestJson<{ tags: TagOption[] }>(`/api/events/${eventId}/guest-tags`),
        requestJson<{ plans: Array<{ id: string; planType?: string; name?: string }> }>(
          `/api/events/${eventId}/seating`
        ),
      ]);
      if (cancelled) return;

      // Tags and seating plans only enrich the import; a name-only paste works
      // without either, so a failure here is never surfaced as an error.
      if (tagResult.ok) {
        setTags((tagResult.data?.tags ?? []).map((tag) => ({ id: tag.id, label: tag.label })));
      }
      if (seatingResult.ok) {
        const mapped = (seatingResult.data?.plans ?? []).map((plan) => ({
          id: plan.id,
          planType: plan.planType,
          label:
            plan.planType === "CEREMONY"
              ? t("dashboard.imp_plan_ceremony")
              : plan.planType === "RECEPTION"
                ? t("dashboard.imp_plan_reception")
                : plan.name || t("dashboard.imp_seating_plan"),
        }));
        setSeatingPlans(mapped);
        setSettings((current) => {
          if (current.seatingPlanId || mapped.length === 0) return current;
          const reception = mapped.find((plan) => plan.planType === "RECEPTION") ?? mapped[0]!;
          return { ...current, seatingPlanId: reception.id };
        });
      }
    }
    void loadHelpers();
    return () => {
      cancelled = true;
    };
  }, [eventId, t]);

  const handleStaged = useCallback(
    (data: { batch: ImportBatchView; suggestions: ColumnSuggestionView[]; truncated?: boolean }) => {
      setBatch(data.batch);
      setSuggestions(data.suggestions ?? []);
      setStep(data.batch.detectedHeaders?.length ? "map" : "review");
      setNotice(
        data.truncated
          ? t("dashboard.imp_truncated")
          : ""
      );
    },
    [t]
  );

  type StagedPayload = {
    batch: ImportBatchView;
    suggestions: ColumnSuggestionView[];
    truncated?: boolean;
  };

  async function stagePaste() {
    if (!pasted.trim()) {
      setError(t("dashboard.imp_need_name"));
      return;
    }
    setBusy(true);
    setError("");
    const result = await requestJson<StagedPayload>("/api/guest-import/batches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId, text: pasted, options: optionsPayload() }),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    handleStaged(result.data);
  }

  async function stageFile(file: File) {
    setBusy(true);
    setError("");
    const form = new FormData();
    form.append("eventId", eventId);
    form.append("file", file);
    form.append("options", JSON.stringify(optionsPayload()));

    const result = await requestJson<StagedPayload>("/api/guest-import/batches", {
      method: "POST",
      body: form,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    handleStaged(result.data);
  }

  async function applyMapping(mapping: Record<number, string>) {
    if (!batch) return;
    setBusy(true);
    setError("");
    const result = await requestJson<StagedPayload>(`/api/guest-import/batches/${batch.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mapping, options: optionsPayload() }),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setBatch(result.data.batch);
    setSuggestions(result.data.suggestions ?? []);
    setStep("review");
  }

  const batchId = batch?.id;

  const refreshBatch = useCallback(async () => {
    if (!batchId) return;
    const result = await requestJson<BatchProgress>(`/api/guest-import/batches/${batchId}`, {
      cache: "no-store",
    });
    if (!result.ok) return;
    setProgress(result.data);
    setBatch(result.data.batch);
  }, [batchId]);

  // Entering review: load the true "what will be created" figures, which the
  // batch counters alone cannot express once duplicates have been decided.
  useEffect(() => {
    if (step === "review") void refreshBatch();
  }, [step, refreshBatch]);

  async function confirm(allowUnreviewedDuplicates = false) {
    if (!batch) return;
    setBusy(true);
    setError("");

    // Save the choices generation reads (message, tags, publish, passes). The
    // API only re-derives rows when a parsing option changed, so the review.
    // renamed guests, corrected allowances, duplicate decisions. Survives.
    const persisted = await requestJson(`/api/guest-import/batches/${batch.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ options: optionsPayload() }),
    });
    if (!persisted.ok) {
      setBusy(false);
      setError(persisted.error);
      return;
    }

    const result = await requestJson(`/api/guest-import/batches/${batch.id}/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ allowUnreviewedDuplicates }),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setStep("generate");
    void refreshBatch();
  }

  // Poll while generation runs. Each GET also self-heals when the jobs worker
  // is offline, so progress advances even without `npm run jobs:worker`.
  useEffect(() => {
    if (step !== "generate" || !batchId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let polls = 0;
    let consecutiveErrors = 0;

    const tick = async () => {
      const result = await requestJson<BatchProgress>(`/api/guest-import/batches/${batchId}`, {
        cache: "no-store",
      });
      if (cancelled) return;

      if (!result.ok) {
        consecutiveErrors += 1;
        // Generation continues server-side, so a flaky poll is not a failed
        // import, but say so rather than spinning silently forever.
        if (consecutiveErrors >= MAX_POLL_ERRORS) {
          setError(t("dashboard.imp_poll_fail", { error: result.error }));
          return;
        }
        timer = setTimeout(tick, POLL_ERROR_BACKOFF_MS);
        return;
      }

      consecutiveErrors = 0;
      setProgress(result.data);
      setBatch(result.data.batch);
      polls += 1;
      if (!result.data.finished) {
        timer = setTimeout(tick, polls < 4 ? POLL_INTERVAL_FAST_MS : POLL_INTERVAL_MS);
      }
    };

    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [step, batchId, t]);

  // Server truth once the review screen has loaded it, batch counters as the
  // first-paint fallback. A duplicate the organiser chose to create counts in
  // the former and is invisible to the latter.
  const pendingRows =
    progress?.pendingRows ??
    (batch ? batch.readyRows + batch.reviewRows + batch.duplicateRows : 0);
  const pendingHeads = progress?.pendingHeads ?? 0;

  function reset() {
    setBatch(null);
    setSuggestions([]);
    setProgress(null);
    setPasted("");
    setStep("source");
    setError("");
    setNotice("");
  }

  return (
    <div className="space-y-6">
      <StepRail step={step} />

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
      {notice && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{notice}</p>}

      {step === "source" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4" /> {t("dashboard.imp_add_guests")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="guest-paste">{t("dashboard.imp_paste")}</Label>
                <Textarea
                  id="guest-paste"
                  rows={10}
                  value={pasted}
                  onChange={(e) => {
                    setPasted(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder={"Ama Serwaa\nMr & Mrs Boateng\nKofi Mensah +1\nThe Asante Family\nKwabena Osei, kwabena@example.com, 0244123456"}
                  className="font-mono text-sm"
                />
                <p className="text-xs text-slate-500">
                  {t("dashboard.imp_paste_hint")}
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Button onClick={stagePaste} disabled={busy || !pasted.trim()}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    {t("dashboard.imp_preview")}
                  </Button>
                  <Button variant="outline" onClick={() => fileInput.current?.click()} disabled={busy}>
                    <Upload className="h-4 w-4" /> {t("dashboard.imp_upload")}
                  </Button>
                  <Button variant="ghost" asChild>
                    <a href="/api/guest-import/template" download>
                      <Download className="h-4 w-4" /> {t("dashboard.imp_download")}
                    </a>
                  </Button>
                  <input
                    ref={fileInput}
                    type="file"
                    accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void stageFile(file);
                      e.target.value = "";
                    }}
                  />
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 text-xs text-slate-600">
                  <p className="font-medium text-slate-800">
                    {t("dashboard.imp_template_note")}
                  </p>
                  <ul className="mt-2 space-y-1">
                    {TEMPLATE_COLUMN_GUIDE.map((col) => {
                      const localized = localizeTemplateGuide(col.header, col.help, t);
                      return (
                      <li key={col.header}>
                        <span className="font-medium text-slate-700">{localized.header}</span>
                        {col.required ? ` ${t("dashboard.imp_required")}` : ""}: {localized.help}
                      </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("dashboard.imp_what")}</CardTitle>
              <p className="text-sm text-slate-500">
                {t("dashboard.imp_what_lede")}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border border-[#0B8A83]/25 bg-[#0B8A83]/5 px-3 py-2.5 text-xs leading-relaxed text-slate-700">
                <p className="inline-flex items-center gap-1.5 font-semibold text-[#0B8A83]">
                  <Sparkles className="h-3.5 w-3.5" /> {t("dashboard.imp_smart")}
                </p>
                <p className="mt-1">
                  {t("dashboard.imp_smart_lede")}
                </p>
              </div>

              <SettingRow
                label={t("dashboard.imp_pass")}
                hint={t("dashboard.imp_pass_hint")}
                checked={settings.issueEntryPass}
                onChange={(v) => setSettings((s) => ({ ...s, issueEntryPass: v }))}
              />
              <SettingRow
                label={t("dashboard.imp_place")}
                hint={t("dashboard.imp_place_hint")}
                checked={settings.enablePlaceCard}
                onChange={(v) => setSettings((s) => ({ ...s, enablePlaceCard: v }))}
              />
              <SettingRow
                label={t("dashboard.imp_seating_apply")}
                hint={t("dashboard.imp_seating_hint")}
                checked={settings.applySeating}
                onChange={(v) => setSettings((s) => ({ ...s, applySeating: v }))}
              />
              {settings.applySeating && seatingPlans.length > 0 && (
                <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <Label htmlFor="import-seating-plan">{t("dashboard.imp_seating_plan")}</Label>
                  <select
                    id="import-seating-plan"
                    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                    value={settings.seatingPlanId ?? ""}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        seatingPlanId: e.target.value || null,
                      }))
                    }
                  >
                    {seatingPlans.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500">
                    {t("dashboard.imp_seating_dual")}
                  </p>
                </div>
              )}
              <SettingRow
                label={t("dashboard.imp_ghana")}
                hint={t("dashboard.imp_ghana_hint")}
                checked={settings.normalizeGhanaPhones}
                onChange={(v) => setSettings((s) => ({ ...s, normalizeGhanaPhones: v }))}
              />
              <SettingRow
                label={t("dashboard.imp_publish")}
                hint={t("dashboard.imp_publish_hint")}
                checked={settings.publishImmediately}
                onChange={(v) => setSettings((s) => ({ ...s, publishImmediately: v }))}
              />

              <div className="space-y-1.5">
                <Label htmlFor="import-duplicate-policy">{t("dashboard.imp_dup_policy")}</Label>
                <select
                  id="import-duplicate-policy"
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  value={settings.duplicatePolicy}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      duplicatePolicy: e.target.value as ImportSettings["duplicatePolicy"],
                    }))
                  }
                >
                  <option value="REVIEW">{t("dashboard.imp_dup_review")}</option>
                  <option value="SKIP">{t("dashboard.imp_dup_skip")}</option>
                  <option value="CREATE_ANYWAY">{t("dashboard.imp_dup_create")}</option>
                </select>
                <p className="text-[11px] text-slate-500">
                  {t("dashboard.imp_dup_hint")}
                </p>
              </div>

              <PartyAllowanceField
                label={t("dashboard.imp_default_party")}
                value={settings.defaultPartySize}
                onChange={(value) => setSettings((s) => ({ ...s, defaultPartySize: value }))}
                hint={t("dashboard.imp_default_party_hint")}
              />

              <div className="space-y-2">
                <Label className="inline-flex items-center gap-1.5">
                  <Tags className="h-3.5 w-3.5" />
                  {t("dashboard.imp_apply_tags")}
                  <span className="font-normal text-slate-500">{t("dashboard.imp_tags_org")}</span>
                </Label>
                {tags.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {t("dashboard.imp_tags_empty")}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((tag) => {
                      const selected = settings.defaultTagIds.includes(tag.id);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() =>
                            setSettings((current) => ({
                              ...current,
                              defaultTagIds: selected
                                ? current.defaultTagIds.filter((id) => id !== tag.id)
                                : [...current.defaultTagIds, tag.id],
                            }))
                          }
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-xs transition-colors",
                            selected
                              ? "border-[#0B8A83] bg-[#0B8A83]/10 text-[#0B8A83]"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                          )}
                          aria-pressed={selected}
                        >
                          {tag.label}
                        </button>
                      );
                    })}
                  </div>
                )}
                <p className="text-[11px] text-slate-500">
                  {t("dashboard.imp_tags_private")}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {step === "map" && batch && (
        <>
          <ColumnMappingPanel suggestions={suggestions} onApply={applyMapping} busy={busy} />
          <Button variant="ghost" onClick={() => setStep("review")}>
            {t("dashboard.imp_skip_guess")}
          </Button>
        </>
      )}

      {step === "review" && batch && (
        <div className="space-y-4">
          <SummaryStrip batch={batch} />
          <ImportPreviewTable
            batchId={batch.id}
            editable
            onChanged={refreshBatch}
            duplicatesInBatch={progress?.unreviewedDuplicates ?? batch.duplicateRows}
          />

          <Card>
            <CardContent className="space-y-1.5 p-4">
              <Label htmlFor="import-message">{t("dashboard.imp_message")}</Label>
              <Textarea
                id="import-message"
                rows={2}
                value={settings.message}
                onChange={(e) => setSettings((s) => ({ ...s, message: e.target.value }))}
                placeholder={t("dashboard.imp_message_ph")}
              />
            </CardContent>
          </Card>

          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:flex-wrap sm:items-center">
            <p className="text-sm text-slate-600">
              {t("dashboard.imp_ready_create", {
                n: pendingRows,
                heads: pendingHeads > 0 ? t("dashboard.imp_heads", { n: pendingHeads }) : "",
                event: eventTitle ? t("dashboard.imp_for_event", { event: eventTitle }) : "",
              })}
            </p>
            <div className="flex gap-2 sm:ml-auto">
              <Button variant="ghost" onClick={reset} disabled={busy}>
                {t("dashboard.imp_start_over")}
              </Button>
              <Button onClick={() => confirm(false)} disabled={busy || pendingRows === 0}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {t("dashboard.imp_create")}
              </Button>
            </div>
          </div>

          {pendingRows === 0 && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              {t("dashboard.imp_all_skip")}
            </p>
          )}

          {error.toLowerCase().includes("duplicate") && (
            <Button variant="outline" onClick={() => confirm(true)} disabled={busy}>
              {t("dashboard.imp_skip_remaining")}
            </Button>
          )}
        </div>
      )}

      {step === "generate" && batch && (
        <GenerationPanel
          batch={batch}
          progress={progress}
          onReset={reset}
          onRefresh={refreshBatch}
        />
      )}
    </div>
  );
}

function SettingRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-slate-500">{hint}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  );
}

function StepRail({ step }: { step: Step }) {
  const { t } = useLocale();
  const steps: { key: Step; label: string }[] = [
    { key: "source", label: t("dashboard.imp_step_names") },
    { key: "map", label: t("dashboard.imp_step_map") },
    { key: "review", label: t("dashboard.imp_step_review") },
    { key: "generate", label: t("dashboard.imp_step_send") },
  ];
  const activeIndex = steps.findIndex((s) => s.key === step);

  return (
    <ol className="flex flex-wrap items-center gap-2 text-sm">
      {steps.map((s, index) => (
        <li key={s.key} className="flex items-center gap-2">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
              index <= activeIndex ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-500"
            }`}
          >
            {index + 1}
          </span>
          <span className={index === activeIndex ? "font-medium" : "text-slate-500"}>{s.label}</span>
          {index < steps.length - 1 && <span className="text-slate-300">›</span>}
        </li>
      ))}
    </ol>
  );
}

function SummaryStrip({ batch }: { batch: ImportBatchView }) {
  const { t } = useLocale();
  const cells = [
    { label: t("dashboard.imp_total"), value: batch.totalRows },
    { label: t("dashboard.imp_ready"), value: batch.readyRows },
    { label: t("dashboard.imp_needs_review"), value: batch.reviewRows },
    { label: t("dashboard.imp_dups"), value: batch.duplicateRows },
    { label: t("dashboard.imp_cannot"), value: batch.invalidRows },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {cells.map((cell) => (
        <div key={cell.label} className="rounded-xl border border-slate-200 p-3 text-center">
          <p className="text-lg font-bold">{cell.value}</p>
          <p className="text-xs text-slate-500">{cell.label}</p>
        </div>
      ))}
    </div>
  );
}

function GenerationPanel({
  batch,
  progress,
  onReset,
  onRefresh,
}: {
  batch: ImportBatchView;
  progress: BatchProgress | null;
  onReset: () => void;
  onRefresh: () => void;
}) {
  const { t } = useLocale();
  const [sending, setSending] = useState(false);
  const [deliveryNote, setDeliveryNote] = useState("");
  const [deliveryError, setDeliveryError] = useState("");
  const [channels, setChannels] = useState<string[]>([]);
  const finished = progress?.finished ?? false;
  const percent = progress?.percent ?? 0;

  async function send() {
    if (channels.length === 0) return;
    setSending(true);
    setDeliveryError("");
    const result = await requestJson<{ queued: number; skipped: number }>(
      `/api/guest-import/batches/${batch.id}/deliveries`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send", channels }),
      }
    );
    setSending(false);

    if (!result.ok) {
      setDeliveryError(result.error);
      return;
    }

    const { queued, skipped } = result.data;
    setDeliveryNote(
      t("dashboard.imp_queued", { n: queued }) +
        (skipped > 0 ? t("dashboard.imp_no_contact", { n: skipped }) : "") +
        t("dashboard.imp_delivery_auto")
    );
    onRefresh();
    // Poking the list endpoint drains the queue inline when no worker is up.
    void requestJson(`/api/guest-import/batches/${batch.id}/deliveries?page=1&limit=1`, {
      cache: "no-store",
    });
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            {finished ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            {finished ? t("dashboard.imp_created_title") : t("dashboard.imp_creating_title")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Progress value={percent} />
          <p className="text-sm text-slate-600">
            {t("dashboard.imp_created_of", { n: progress?.batch.generatedRows ?? 0, total: batch.totalRows })}
            {progress?.batch.failedRows ? t("dashboard.imp_failed_count", { n: progress.batch.failedRows }) : ""}
            {progress?.batch.generatedHeads
              ? t("dashboard.imp_seats", { n: progress.batch.generatedHeads })
              : ""}
          </p>
          {!finished && (
            <p className="text-xs text-slate-500">
              {(progress?.batch.generatedRows ?? 0) === 0
                ? t("dashboard.imp_starting")
                : t("dashboard.imp_background")}
            </p>
          )}
          {finished && (progress?.batch.failedRows ?? 0) > 0 && (
            <p className="text-xs text-amber-700">
              {t("dashboard.imp_some_failed")}
            </p>
          )}
        </CardContent>
      </Card>

      {finished && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Send className="h-4 w-4" /> {t("dashboard.imp_send")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {["EMAIL", "SMS", "WHATSAPP"].map((channel) => (
                <button
                  key={channel}
                  type="button"
                  onClick={() =>
                    setChannels((prev) =>
                      prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel]
                    )
                  }
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    channels.includes(channel)
                      ? "border-brand-500 bg-brand-50 text-brand-700"
                      : "border-slate-200 text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {channel === "WHATSAPP" ? "WhatsApp" : channel === "SMS" ? t("dashboard.imp_sms") : t("dashboard.imp_email")}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500">
              {t("dashboard.imp_send_hint")}
            </p>
            {deliveryError && (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{deliveryError}</p>
            )}
            {deliveryNote && <p className="text-sm text-slate-700">{deliveryNote}</p>}
            <div className="flex flex-wrap gap-2">
              <Button onClick={send} disabled={sending || channels.length === 0}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {t("dashboard.imp_queue")}
              </Button>
              <Button variant="ghost" onClick={onReset}>
                <RotateCcw className="h-4 w-4" /> {t("dashboard.imp_another")}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="h-4 w-4" /> {t("dashboard.imp_imported_rows")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ImportPreviewTable
            batchId={batch.id}
            editable={false}
            refreshKey={progress?.batch.generatedRows ?? 0}
          />
        </CardContent>
      </Card>
    </div>
  );
}
