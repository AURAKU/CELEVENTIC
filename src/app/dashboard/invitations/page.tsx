"use client";

import { Suspense, useState, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { InvitationsTabs, type InvitationsTab } from "@/components/dashboard/invitations-tabs";
import { MyInvitationsPanel } from "@/components/dashboard/my-invitations-panel";
import { InvitationAnalyticsClient } from "@/app/dashboard/invitation-analytics/invitation-analytics-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Mail, Copy, Check, Users, ExternalLink, Palette } from "lucide-react";
import { EventPicker } from "@/components/dashboard/event-picker";
import { useEventContext } from "@/hooks/use-event-context";
import { TemplatePicker } from "@/components/invitation/template-picker";
import { MediaUploader } from "@/components/invitation/media-uploader";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";
import { InvitationStudioPreview } from "@/components/invitation/invitation-studio-preview";
import { getUniqueTemplatePresets, getTemplatePreset } from "@/lib/invitation-templates";
import type { InvitationDesignConfig, InvitationMediaAsset } from "@/types/invitation-design";
import type { UploadAnalysisResult } from "@/services/invitations/invitation-inspiration.service";
import { InspirationInsights } from "@/components/invitation/inspiration-insights";
import { PlaceCardEditorPanel } from "@/components/invitation/place-card-editor-panel";
import { getClientAppUrl } from "@/lib/app-url";
import { PaginationBar } from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import { DEFAULT_LIMIT } from "@/lib/pagination";
import { FormDraftStatusBar } from "@/components/forms/form-draft-status-bar";
import { isBlankFormDraft, readFormDraft, useFormDraft } from "@/hooks/use-form-draft";
import { useSession } from "next-auth/react";
import { useLocale } from "@/components/i18n/locale-provider";

interface InvitationResult {
  id: string;
  name: string;
  shareUrl: string;
  uniqueLink: string;
}

interface InvitationListItem {
  id: string;
  name: string;
  uniqueLink: string;
  status: string;
  _count: { guests: number };
}

const BUILD_MODES = [
  { value: "template", labelKey: "dashboard.studio_mode_template" },
  { value: "inspired", labelKey: "dashboard.studio_mode_inspired" },
  { value: "similar", labelKey: "dashboard.studio_mode_similar" },
  { value: "improved", labelKey: "dashboard.studio_mode_improved" },
] as const;

function InvitationsHubContent() {
  const searchParams = useSearchParams();
  const tab = (searchParams.get("tab") ?? "studio") as InvitationsTab;
  const activeTab: InvitationsTab = tab === "store" || tab === "analytics" ? tab : "studio";

  if (activeTab === "store") {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <InvitationsHubHeader active={activeTab} />
        <MyInvitationsPanel />
      </div>
    );
  }

  if (activeTab === "analytics") {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <InvitationsHubHeader active={activeTab} />
        <InvitationAnalyticsClient />
      </div>
    );
  }

  return <InvitationStudioContent />;
}

function InvitationsHubHeader({ active }: { active: InvitationsTab }) {
  const { t } = useLocale();
  return (
    <div data-tour="invitation-studio" data-tour-root="1" className="space-y-4">
      <span data-tour="invitation-create" className="sr-only" />
      <span data-tour="invitation-distribute" className="sr-only" />

      <div>
        <h1 className="text-2xl font-bold">{t("dashboard.studio_title")}</h1>
        <p className="page-subtitle">{t("dashboard.studio_lede")}</p>
      </div>
      <InvitationsTabs active={active} />
    </div>
  );
}

function InvitationsLoading() {
  const { t } = useLocale();
  return <p className="text-slate-500 py-12 text-center">{t("common.loading")}</p>;
}

export default function InvitationsPage() {
  return (
    <div className="space-y-4">
      <AppFamilyNav family="events" />
      <Suspense fallback={<InvitationsLoading />}>
        <InvitationsHubContent />
      </Suspense>
    </div>
  );
}

function InvitationStudioContent() {
  const { t } = useLocale();
  const { data: session } = useSession();
  const { events, eventId, setEventId, selectedEvent, loading: eventsLoading } = useEventContext();
  const { page, setPage, appendToParams } = usePagination(DEFAULT_LIMIT);
  const [form, setForm] = useState({ name: "", message: "", introText: "" });
  const [layoutSlug, setLayoutSlug] = useState("classic-gold");
  const [buildMode, setBuildMode] = useState<InvitationDesignConfig["buildMode"]>("inspired");
  const [media, setMedia] = useState<InvitationMediaAsset[]>([]);
  const [aiAnalysis, setAiAnalysis] = useState<UploadAnalysisResult | null>(null);
  const [result, setResult] = useState<InvitationResult | null>(null);
  const [invitations, setInvitations] = useState<InvitationListItem[]>([]);
  const [invitationsTotal, setInvitationsTotal] = useState(0);
  const [invitationsPages, setInvitationsPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [placeCardFor, setPlaceCardFor] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(true);
  const [draftReady, setDraftReady] = useState(false);
  const [restoredFromDraft, setRestoredFromDraft] = useState(false);

  const draft = useFormDraft({
    formId: "dashboard-invitation-studio",
    userId: session?.user?.id,
    eventId: eventId || undefined,
    value: form,
    enabled: Boolean(eventId) && draftReady,
    restoreOnMount: false,
    debounceMs: 400,
    isEmpty: (v) => isBlankFormDraft(v),
  });

  useEffect(() => {
    if (!eventId) {
      setForm({ name: "", message: "", introText: "" });
      setDraftReady(false);
      setRestoredFromDraft(false);
      return;
    }
    setDraftReady(false);
    const saved = readFormDraft<{ name: string; message: string; introText: string }>({
      formId: "dashboard-invitation-studio",
      userId: session?.user?.id,
      eventId,
    });
    if (saved && !isBlankFormDraft(saved)) {
      setForm({ name: saved.name ?? "", message: saved.message ?? "", introText: saved.introText ?? "" });
      setRestoredFromDraft(true);
    } else {
      setForm({ name: "", message: "", introText: "" });
      setRestoredFromDraft(false);
    }
    setDraftReady(true);
  }, [eventId, session?.user?.id]);

  function handleClearDraft() {
    draft.clearDraft();
    setRestoredFromDraft(false);
    setForm({ name: "", message: "", introText: "" });
  }

  useEffect(() => {
    if (!eventId) return;
    const params = appendToParams(new URLSearchParams({ eventId }));
    fetch(`/api/invitations?${params}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setInvitations(d.data.items ?? []);
          setInvitationsTotal(d.data.total ?? 0);
          setInvitationsPages(d.data.pages ?? 1);
        }
      });
  }, [eventId, result, appendToParams]);

  useEffect(() => {
    if (!media.length || buildMode === "template") return;
    const primary = media[0];
    fetch("/api/invitations/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: primary.url, type: primary.type, name: primary.name, buildMode }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setAiAnalysis(d.data);
          setLayoutSlug(d.data.suggestedLayout);
        }
      });
  }, [buildMode, media]);

  const designConfig = useMemo((): InvitationDesignConfig => {
    if (aiAnalysis && media.length > 0 && buildMode !== "template") {
      return {
        ...aiAnalysis.designConfig,
        media,
        introText: form.introText || aiAnalysis.designConfig.introText,
        buildMode,
      };
    }

    const preset = getTemplatePreset(layoutSlug) ?? getUniqueTemplatePresets()[0];
    let config = { ...preset.config, introText: form.introText || preset.config.introText, media, buildMode };

    if (media.length > 0 && buildMode === "template") {
      config = { ...config, layout: layoutSlug as typeof config.layout };
    }

    return config;
  }, [layoutSlug, form.introText, media, buildMode, aiAnalysis]);

  const previewEvent = useMemo(() => ({
    title: selectedEvent?.title,
    hostName: undefined,
    startDate: selectedEvent?.startDate,
    startDateRaw: selectedEvent?.startDate,
    venueName: undefined,
    landmark: undefined,
    coverImageUrl: media.find((m) => m.type === "image")?.url ?? null,
  }), [selectedEvent, media]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!eventId) { setError(t("dashboard.studio_need_event")); return; }
    if (!form.name.trim()) { setError(t("dashboard.studio_need_name")); return; }

    setLoading(true);
    setError("");

    const res = await fetch("/api/invitations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId,
        name: form.name.trim(),
        message: form.message.trim() || undefined,
        designConfig,
      }),
    });

    const data = await res.json();
    if (res.ok) {
      draft.clearDraft();
      setResult(data.data);
      setForm({ name: "", message: "", introText: "" });
      setMedia([]);
      setAiAnalysis(null);
      setLayoutSlug("classic-gold");
    } else {
      setError(data.error || t("dashboard.studio_create_failed"));
    }
    setLoading(false);
  }

  function copyLink(url: string) {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const appUrl = getClientAppUrl();

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <InvitationsHubHeader active="studio" />

      <Card>
        <CardContent className="p-4">
          <EventPicker events={events} value={eventId} onChange={setEventId} loading={eventsLoading} />
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-600">{error}</div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Palette className="h-4 w-4 text-brand-600" /> {t("dashboard.studio_choose_template")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <TemplatePicker
                templates={getUniqueTemplatePresets()}
                selected={layoutSlug}
                onSelect={setLayoutSlug}
                disabled={!eventId}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("dashboard.studio_upload_title")}</CardTitle>
              <p className="text-xs text-slate-500">{t("dashboard.studio_upload_hint")}</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <MediaUploader
                assets={media}
                onChange={setMedia}
                onAnalysis={(a) => {
                  setAiAnalysis(a);
                  if (a) {
                    setLayoutSlug(a.suggestedLayout);
                    setBuildMode("inspired");
                  }
                }}
                buildMode={buildMode}
                disabled={!eventId}
              />
              <InspirationInsights analysis={aiAnalysis} />
              {media.length > 0 && (
                <div className="space-y-2">
                  <Label>{t("dashboard.studio_build_mode")}</Label>
                  <Select value={buildMode} onValueChange={(v) => setBuildMode(v as typeof buildMode)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {BUILD_MODES.map((m) => (
                        <SelectItem key={m.value} value={m.value}>{t(m.labelKey)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Mail className="h-4 w-4 text-brand-600" /> {t("dashboard.studio_details")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-4">
                <FormDraftStatusBar
                  status={draft.status}
                  hasDraft={draft.hasDraft}
                  wasRestored={restoredFromDraft}
                  lastSavedAt={draft.lastSavedAt}
                  onClear={handleClearDraft}
                />
                <div className="space-y-2">
                  <Label>{t("dashboard.studio_name")}</Label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder={t("dashboard.studio_name_placeholder")}
                    required
                    disabled={!eventId}
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t("dashboard.studio_intro")}</Label>
                  <Input
                    value={form.introText}
                    onChange={(e) => setForm({ ...form, introText: e.target.value })}
                    placeholder={t("dashboard.studio_intro_placeholder")}
                    disabled={!eventId}
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t("dashboard.studio_message")}</Label>
                  <Textarea
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder={t("dashboard.studio_message_placeholder")}
                    rows={3}
                    disabled={!eventId}
                  />
                </div>
                <Button type="submit" disabled={loading || !eventId} className="w-full">
                  {loading ? t("dashboard.studio_creating") : t("dashboard.studio_generate")}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm text-slate-700">{t("dashboard.studio_preview")}</h2>
            <Button variant="ghost" size="sm" onClick={() => setShowPreview(!showPreview)}>
              {showPreview ? t("common.hide") : t("common.show")}
            </Button>
          </div>
          {showPreview && eventId && (
            <InvitationStudioPreview
              design={designConfig}
              event={previewEvent}
              message={form.message}
              invitationName={form.name || t("dashboard.studio_your_invitation")}
            />
          )}
          {!eventId && (
            <Card><CardContent className="py-16 text-center text-slate-500 text-sm">{t("dashboard.studio_select_event")}</CardContent></Card>
          )}
        </div>
      </div>

      {result && (
        <Card className="border-brand-200 bg-brand-50/50">
          <CardContent className="p-6 space-y-4">
            <p className="font-medium text-brand-800">{t("dashboard.studio_created")}</p>
            <div className="flex items-center gap-2">
              <Input value={result.shareUrl} readOnly className="bg-white" />
              <Button size="icon" variant="outline" onClick={() => copyLink(result.shareUrl)}>
                {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
              </Button>
              <Button size="icon" variant="outline" asChild>
                <a href={result.shareUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/guests?eventId=${eventId}`}>
                  <Users className="h-4 w-4" /> {t("dashboard.add_guests")}
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a href={result.shareUrl} target="_blank" rel="noopener noreferrer">{t("dashboard.studio_preview_invite")}</a>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {invitations.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">{t("dashboard.studio_existing")}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {invitations.map((inv) => {
              const shareUrl = `${appUrl}/invite/${inv.uniqueLink}`;
              const placeCardOpen = placeCardFor === inv.id;
              return (
                <div key={inv.id} className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-lg border">
                    <div>
                      <p className="font-medium">{inv.name}</p>
                      <p className="text-xs text-slate-500">{t("invite.place_list_guests", { n: inv._count.guests })}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{inv.status}</Badge>
                      <Button
                        size="sm"
                        variant={placeCardOpen ? "secondary" : "ghost"}
                        onClick={() => setPlaceCardFor(placeCardOpen ? null : inv.id)}
                        aria-expanded={placeCardOpen}
                      >
                        {t("invite.place_list_button")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => copyLink(shareUrl)}>
                        <Copy className="h-3 w-3" />
                      </Button>
                      <Button size="sm" variant="outline" asChild>
                        <a href={shareUrl} target="_blank" rel="noopener noreferrer">{t("invite.place_list_view")}</a>
                      </Button>
                    </div>
                  </div>
                  {placeCardOpen && (
                    <PlaceCardEditorPanel
                      invitationId={inv.id}
                      partySize={Math.max(1, inv._count.guests)}
                    />
                  )}
                </div>
              );
            })}
            <PaginationBar page={page} pages={invitationsPages} total={invitationsTotal} limit={DEFAULT_LIMIT} onPageChange={setPage} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
