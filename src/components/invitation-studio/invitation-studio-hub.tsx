"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { localizeCinematicTagline } from "@/lib/dashboard/organizer-chrome-i18n";
import { localizeStudioSceneTitle } from "@/lib/invitation-studio/studio-chrome-i18n";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from "react";
import {
  Palette,
  Sparkles,
  Type,
  MousePointer,
  Layout,
  Music,
  Layers,
  Wind,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getUniqueTemplatePresets,
  CATALOG_DNA_EXPERIENCE_KEYS,
  CATALOG_DNA_STUDIO_KEYS,
} from "@/lib/invitation-templates";
import {
  getInvitationTheme,
  WEDDING_THEME_IDS,
  FUNERAL_THEME_IDS,
} from "@/lib/invitation-theme/theme-registry";
import { applyThemeToDesign } from "@/lib/invitation-theme/theme-compat";
import {
  FONT_STACKS,
  THANK_YOU_FONT_OPTIONS,
  resolveThankYouFontStack,
} from "@/lib/invitation-theme/fonts";
import {
  INVITATION_FONT_PRESETS,
  type InvitationFontPreset,
} from "@/lib/invitation-theme/font-presets";
import type { FontId } from "@/lib/invitation-theme/theme-types";
import { categoryForBlueprint } from "@/lib/invite-blueprints/blueprint-registry";
import type { InvitationDesignConfig } from "@/types/invitation-design";
import {
  BUTTON_POSITION_OPTIONS,
  DEFAULT_STUDIO_CONFIG,
} from "@/lib/invitation-studio/studio-types";
import type {
  EventExperienceConfig,
  OpeningExperienceId,
  OutroExperienceId,
  SceneTransitionId,
} from "@/lib/experience/experience-types";
import { DEFAULT_HUB_TABS } from "@/lib/experience/experience-types";
import {
  filterOpeningsForEventType,
  isWeddingEventType,
  WEDDING_ALLOWED_OUTROS,
} from "@/lib/invitation/wedding-experience-filters";
import { introLinePlaceholderForEventType } from "@/lib/invitation/catalog-event-type";
import {
  OPENING_EXPERIENCES,
  mapLegacyRevealMode,
  mapOpeningToLegacyRevealMode,
} from "@/lib/experience/opening-experiences";
import { ENVIRONMENT_PRESETS } from "@/lib/experience/environment-presets";
import { INTRO_DURATION_OPTIONS } from "@/lib/experience/celeventic-palette";
import { INTRO_VARIANT_OPTIONS } from "@/lib/experience/intro-variants";
import { SLIDESHOW_STYLE_OPTIONS } from "@/lib/invitation/slideshow-styles";
import type { SlideshowStyleId } from "@/lib/invitation/slideshow-styles";
import { EXTENDED_BUTTON_STYLES } from "@/lib/invitation/invitation-button-styles";
import { EXPERIENCE_THEME_PRESETS } from "@/lib/experience/theme-presets";
import {
  enrichDesignWithExperienceDNA,
  getExperienceCollectionsList,
  getTemplateExperienceDNA,
} from "@/lib/experience/experience-engine-v2";
import { TemplateStudioMediaPanel } from "@/components/invitation-studio/template-studio-media-panel";
import { MusicPreferenceEditor } from "@/components/music/music-preference-editor";
import { WeddingBoardStudioPanel } from "@/components/invitation-studio/wedding-board-studio-panel";
import { VisionBoardStudioPanel } from "@/components/invitation-studio/vision-board-studio-panel";
import { FashionHouseStudioPanel } from "@/components/invitation-studio/fashion-house-studio-panel";
import { AureliaEditorialStudioPanel } from "@/components/invitation-studio/aurelia-editorial-studio-panel";
import { isAureliaEditorialLayout } from "@/lib/experience/aurelia-editorial";
import { mergeFashionHouse } from "@/lib/experience/luxury-fashion";
import { syncDesignMediaHero } from "@/lib/invitation/studio-media-utils";
import type { MusicSelection } from "@/lib/music/music-types";
import {
  TYPOGRAPHY_PACKS,
  getTypographyPack,
  type TypographyCategoryId,
} from "@/lib/experience/typography-engine";
import {
  BACKGROUND_PACKS,
  getBackgroundPack,
  type BackgroundTypeId,
} from "@/lib/experience/background-engine";
import type { HeroLayoutId, ExperiencePacing } from "@/lib/experience/experience-types";
import type { InvitationFeatureFlags } from "@/lib/invitation/admin-feature-flags";
import { DEFAULT_INVITATION_FEATURE_FLAGS } from "@/lib/invitation/admin-feature-flags";
import type { InvitationMediaLimits } from "@/lib/invitation/media-limits";
import { DEFAULT_INVITATION_MEDIA_LIMITS } from "@/lib/invitation/media-limits";
import {
  StudioToolbar,
  type StudioDevice,
} from "@/components/invitation-studio/studio-toolbar";
import { StudioScenesPanel } from "@/components/invitation-studio/studio-scenes-panel";
import { StudioCanvas, STUDIO_DEVICE_STORAGE_KEY } from "@/components/invitation-studio/studio-canvas";
import {
  StudioPropertiesPanel,
  PropSection,
  type StudioPropCategory,
} from "@/components/invitation-studio/studio-properties-panel";
import { StudioPublishChecklist } from "@/components/invitation-studio/studio-publish-checklist";
import { StudioLayersPanel } from "@/components/invitation-studio/studio-layers-panel";
import type { StudioSaveStatus } from "@/hooks/use-studio-autosave";
import type { StudioPublishContext } from "@/lib/invitation-studio/publish-validation";
import {
  mergeLayers,
  layersToOrderAndHidden,
  type StudioLayer,
  type StudioLayerId,
  type SnapGuideId,
} from "@/lib/invitation-studio/studio-layers";
import {
  mergeScenesWithTabs,
  enabledTabsFromScenes,
  toggleSceneVisibility,
} from "@/lib/invitation-studio/studio-scenes";
import type { StudioSceneConfig } from "@/lib/experience/experience-types";
import { STUDIO_BUTTON_ACTION_OPTIONS } from "@/lib/experience-engine/action-registry";
import type { StudioSnapshot } from "@/lib/invitation-studio/studio-history";

const ORNAMENT_OPTIONS = [
  { id: "gold-frame", labelKey: "istudio.ornament_gold" },
  { id: "vine", labelKey: "istudio.ornament_vine" },
  { id: "lace", labelKey: "istudio.ornament_lace" },
  { id: "floral", labelKey: "istudio.ornament_floral" },
  { id: "hexagon", labelKey: "istudio.ornament_hexagon" },
  { id: "none", labelKey: "istudio.none" },
] as const;

/** Heading/body live-bind to `--font-display` / `--font-sans` (scoped to the invite viewport), * registered FontIds only, so the studio pick always resolves to an already-loaded next/font.
 * Script currently only feeds designConfig (visual wiring is a template-by-template follow-up). */
const INVITE_FONT_OPTIONS = THANK_YOU_FONT_OPTIONS;
const OPENING_CATEGORIES = [
  "envelope",
  "curtain",
  "palace",
  "interactive",
  "instant",
] as const;

const OUTRO_OPTIONS: { id: OutroExperienceId; labelKey: string }[] = [
  { id: "thank-you-fade", labelKey: "istudio.outro_thank_you" },
  { id: "fireworks", labelKey: "istudio.outro_fireworks" },
  { id: "lanterns", labelKey: "istudio.outro_lanterns" },
  { id: "butterflies", labelKey: "istudio.outro_butterflies" },
  { id: "rose-petals", labelKey: "istudio.outro_petals" },
  { id: "golden-sparkles", labelKey: "istudio.outro_sparkles" },
  { id: "closing-curtain", labelKey: "istudio.outro_curtain" },
  { id: "memory-slideshow", labelKey: "istudio.outro_slideshow" },
  { id: "final-quote", labelKey: "istudio.outro_quote" },
  { id: "see-you-soon", labelKey: "istudio.outro_soon" },
  { id: "upload-memories", labelKey: "istudio.outro_upload" },
  { id: "seal-reform", labelKey: "istudio.outro_seal" },
  { id: "credits-page", labelKey: "istudio.outro_credits" },
  { id: "candle-legacy", labelKey: "istudio.outro_candle" },
  { id: "none", labelKey: "istudio.none" },
];

const SCENE_TRANSITIONS: { id: SceneTransitionId; labelKey: string }[] = [
  { id: "fade", labelKey: "istudio.trans_fade" },
  { id: "slide", labelKey: "istudio.trans_slide" },
  { id: "curtain", labelKey: "istudio.trans_curtain" },
  { id: "door", labelKey: "istudio.trans_door" },
  { id: "book", labelKey: "istudio.trans_book" },
  { id: "sparkle", labelKey: "istudio.trans_sparkle" },
];

const PACING_OPTIONS: { id: ExperiencePacing; labelKey: string }[] = [
  { id: "slow", labelKey: "istudio.pace_slow" },
  { id: "medium", labelKey: "istudio.pace_medium" },
  { id: "fast", labelKey: "istudio.pace_fast" },
];

const ANIMATION_OPTIONS = [
  { id: "fade", labelKey: "istudio.anim_fade" },
  { id: "ken-burns", labelKey: "istudio.anim_ken" },
  { id: "parallax", labelKey: "istudio.anim_parallax" },
  { id: "none", labelKey: "istudio.anim_static" },
] as const;

function formatHeroLayoutLabel(id: HeroLayoutId): string {
  return id
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export interface InvitationStudioHubHandle {
  openPublishChecklist: () => void;
}

export interface InvitationStudioHubProps {
  design: InvitationDesignConfig;
  event: {
    title: string;
    hostName: string;
    description?: string | null;
    startDate: string;
    startDateRaw?: string;
    venueName?: string | null;
    landmark?: string | null;
    mapsLink?: string | null;
    contactPhone?: string | null;
    dressCode?: string | null;
  };
  message?: string;
  eventType?: string;
  musicSelection?: MusicSelection | null;
  onMusicChange?: (selection: MusicSelection | null) => void;
  galleryUrls?: string[];
  onGalleryChange?: (urls: string[]) => void;
  onChange: (design: InvitationDesignConfig) => void;
  onSave?: () => Promise<void>;
  saving?: boolean;
  /** Order id, enables Sections editor deep-link */
  orderId?: string;
  catalogSlug?: string | null;
  /** History / autosave wiring from parent */
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  saveStatus?: StudioSaveStatus;
  lastSavedAt?: Date | null;
  onSaveNow?: () => void;
  onRequestPreview?: () => void;
  publishContext?: StudioPublishContext;
  versions?: StudioSnapshot[];
  onSaveVersion?: (label: string) => void;
  onRestoreVersion?: (id: string) => void;
}

export const InvitationStudioHub = forwardRef<
  InvitationStudioHubHandle,
  InvitationStudioHubProps
>(function InvitationStudioHub(
  {
    design,
    event,
    message,
    eventType,
    musicSelection,
    onMusicChange,
    galleryUrls = [],
    onGalleryChange,
    onChange,
    onSave,
    saving,
    orderId,
    catalogSlug,
    canUndo = false,
    canRedo = false,
    onUndo,
    onRedo,
    saveStatus = "idle",
    lastSavedAt,
    onSaveNow,
    onRequestPreview,
    publishContext,
    versions = [],
    onSaveVersion,
    onRestoreVersion,
  },
  ref
) {
  const { t } = useLocale();
  const [device, setDeviceState] = useState<StudioDevice>(() => {
    if (typeof window === "undefined") return "mobile";
    const stored = window.sessionStorage.getItem(STUDIO_DEVICE_STORAGE_KEY);
    return stored === "mobile" || stored === "tablet" || stored === "desktop" ? stored : "mobile";
  });
  const setDevice = useCallback((next: StudioDevice) => {
    setDeviceState(next);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(STUDIO_DEVICE_STORAGE_KEY, next);
    }
  }, []);
  const [leftTab, setLeftTab] = useState<"scenes" | "assets">("scenes");
  const [propCategory, setPropCategory] = useState<StudioPropCategory>("experience");
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<"scenes" | "assets" | "props" | null>(null);
  const [featureFlags, setFeatureFlags] = useState<InvitationFeatureFlags>(
    DEFAULT_INVITATION_FEATURE_FLAGS
  );
  const [mediaLimits, setMediaLimits] = useState<InvitationMediaLimits>(
    DEFAULT_INVITATION_MEDIA_LIMITS
  );

  useImperativeHandle(ref, () => ({
    openPublishChecklist: () => setChecklistOpen(true),
  }));

  const studio = design.studio ?? DEFAULT_STUDIO_CONFIG;
  const experience = design.experience ?? {};
  const scenes = useMemo(
    () => mergeScenesWithTabs(experience.scenes, experience.enabledTabs ?? DEFAULT_HUB_TABS, eventType),
    [experience.scenes, experience.enabledTabs, eventType]
  );
  const activeScene =
    scenes.find((s) => s.id === selectedSceneId) ?? scenes[0] ?? null;

  function patchDesign(patch: Partial<InvitationDesignConfig>) {
    onChange({ ...design, ...patch });
  }

  /**
   * A control bound to catalog ceremony DNA has to claim the design as
   * customized, otherwise `applyCatalogCreativeIdentity` reinstates the SKU
   * default when the guest page renders and the host's edit never goes live.
   */
  function patchStudio(patch: Partial<typeof studio>) {
    const touchesDna = CATALOG_DNA_STUDIO_KEYS.some((key) => key in patch);
    onChange({
      ...design,
      studio: { ...studio, ...patch },
      ...(touchesDna ? { experience: { ...experience, experienceCustomized: true } } : {}),
    });
  }

  function patchExperience(patch: Partial<EventExperienceConfig>) {
    const touchesDna = CATALOG_DNA_EXPERIENCE_KEYS.some((key) => key in patch);
    onChange({
      ...design,
      experience: {
        ...experience,
        ...patch,
        ...(touchesDna ? { experienceCustomized: true } : {}),
      },
    });
  }

  /** Applies a curated font-pairing preset across role-based fonts + the thank-you section. */
  function applyFontPreset(preset: InvitationFontPreset) {
    onChange({
      ...design,
      fonts: {
        heading: preset.headingFont,
        script: preset.scriptFont,
        body: preset.bodyFont,
        eyebrow: preset.eyebrowFont,
        presetId: preset.id,
      },
      experience: {
        ...experience,
        thankYouFontFamily: preset.bodyFont,
        thankYouEyebrowFontFamily: preset.eyebrowFont,
        thankYouScriptFontFamily: preset.scriptFont,
        experienceCustomized: true,
      },
    });
  }

  function setOpeningExperience(id: OpeningExperienceId) {
    onChange({
      ...design,
      experience: { ...experience, openingExperience: id },
      studio: { ...studio, revealMode: mapOpeningToLegacyRevealMode(id) },
    });
  }

  function handleScenesChange(next: StudioSceneConfig[]) {
    const tabs = enabledTabsFromScenes(next);
    patchExperience({
      scenes: next,
      enabledTabs: tabs,
      experienceCustomized: true,
    });
    if (selectedSceneId && !next.some((s) => s.id === selectedSceneId)) {
      setSelectedSceneId(next[0]?.id ?? null);
    }
  }

  const activeOpening =
    experience.openingExperience ??
    mapLegacyRevealMode(studio.revealMode ?? "envelope");

  function patchColors(key: keyof InvitationDesignConfig["colors"], value: string) {
    onChange({
      ...design,
      colors: { ...design.colors, [key]: value },
      experience: { ...experience, experienceCustomized: true },
    });
  }

  useEffect(() => {
    fetch("/api/invitations/studio-settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setFeatureFlags(d.data.flags);
          setMediaLimits(d.data.limits);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const meta = e.metaKey || e.ctrlKey;
      if (!meta) return;
      if (e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        onUndo?.();
      } else if ((e.key === "z" && e.shiftKey) || e.key === "y") {
        e.preventDefault();
        onRedo?.();
      } else if (e.key === "s") {
        e.preventDefault();
        onSaveNow?.();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onUndo, onRedo, onSaveNow]);

  const templatePresets = useMemo(() => getUniqueTemplatePresets(), []);

  function applyPreset(slug: string) {
    const preset = templatePresets.find((p) => p.slug === slug);
    if (!preset) return;
    const { experience: _e, ...configWithoutExperience } = preset.config;
    const merged = enrichDesignWithExperienceDNA({
      ...configWithoutExperience,
      media: design.media,
      studio: { ...DEFAULT_STUDIO_CONFIG, ...preset.config.studio, ...design.studio },
    });
    onChange(merged);
  }

  const previewDesign = useMemo(() => enrichDesignWithExperienceDNA(design), [design]);
  const dna = getTemplateExperienceDNA(design.layout);
  const collections = getExperienceCollectionsList();
  const HERO_LAYOUTS: HeroLayoutId[] = [
    "classic-centered",
    "vine-arch",
    "lace-frame",
    "hexagon-stack",
    "rings-spotlight",
    "media-canvas",
    "glass-frost",
    "garden-card",
    "royal-palace",
    "velvet-stage",
    "kente-weave",
    "garden-bloom",
    "boarding-pass",
    "crystal-prism",
    "islamic-arch",
    "memorial-candle",
    "neon-pulse",
    "corporate-grid",
    "editorial-split",
    "passport-stamp",
    "fullscreen-type",
    "magazine-stack",
    "fashion-editorial",
  ];

  function applyTypographyPack(id: TypographyCategoryId) {
    const pack = getTypographyPack(id);
    if (!pack) return;
    onChange({
      ...design,
      fonts: { heading: pack.heading, script: pack.script, body: pack.body },
      experience: {
        ...experience,
        typographyPackId: pack.id,
        experienceCustomized: true,
      },
    });
  }

  function applyBackgroundPack(id: BackgroundTypeId) {
    const pack = getBackgroundPack(id);
    if (!pack) return;
    onChange({
      ...design,
      colors: { ...design.colors, background: pack.preview },
      experience: {
        ...experience,
        backgroundPackId: pack.id,
        experienceCustomized: true,
      },
    });
  }

  function applyExperienceDNAFromTemplate() {
    onChange(
      enrichDesignWithExperienceDNA({
        ...design,
        experience: { ...experience, experienceCustomized: false },
      })
    );
  }

  const pagedThemeIds = design.blueprintId
    ? categoryForBlueprint(design.blueprintId) === "funeral"
      ? FUNERAL_THEME_IDS
      : WEDDING_THEME_IDS
    : [];

  const checklistCtx: StudioPublishContext = publishContext ?? {
    design,
    eventTitle: event.title,
    eventDate: event.startDateRaw ?? event.startDate,
    hostName: event.hostName,
    galleryUrls,
    musicSelection,
    mapsLink: event.mapsLink,
    venueName: event.venueName,
  };

  function selectScene(id: string) {
    setSelectedSceneId(id);
    setPropCategory("experience");
  }

  function patchActiveScene(patch: Partial<StudioSceneConfig>) {
    if (!activeScene) return;
    handleScenesChange(
      scenes.map((s) => (s.id === activeScene.id ? { ...s, ...patch } : s))
    );
  }

  async function handlePublishContinue() {
    setChecklistOpen(false);
    if (onRequestPreview) {
      onRequestPreview();
    } else if (onSave) {
      await onSave();
    }
  }

  const assetsSlot =
    onGalleryChange && (featureFlags.slideshow || featureFlags.videoUpload) ? (
      <TemplateStudioMediaPanel
        design={design}
        galleryUrls={galleryUrls}
        onDesignChange={onChange}
        onGalleryChange={onGalleryChange}
        maxGalleryImages={mediaLimits.maxPhotos}
        allowVideoBackground={mediaLimits.allowVideoBackground}
        orderId={orderId}
      />
    ) : (
      <p className="text-xs text-slate-500">{t("istudio.media_unavailable")}</p>
    );

  return (
    <div className="-mx-4 flex h-[calc(100dvh-8.5rem)] min-h-[560px] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm sm:-mx-0">
      <StudioToolbar
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={() => onUndo?.()}
        onRedo={() => onRedo?.()}
        device={device}
        onDeviceChange={setDevice}
        saveStatus={saveStatus}
        lastSavedAt={lastSavedAt}
        onSaveNow={() => onSaveNow?.() ?? void onSave?.()}
        onPreview={() => setChecklistOpen(true)}
        onPublishCheck={() => setChecklistOpen(true)}
        saving={saving}
        versions={versions}
        onSaveVersion={onSaveVersion}
        onRestoreVersion={onRestoreVersion}
      />

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)_300px]">
        {/* Left, Scenes / Assets */}
        <div className="hidden min-h-0 lg:block">
          <StudioScenesPanel
            scenes={scenes}
            selectedSceneId={activeScene?.id ?? null}
            onSelectScene={selectScene}
            onScenesChange={handleScenesChange}
            leftTab={leftTab}
            onLeftTabChange={setLeftTab}
            assetsSlot={assetsSlot}
            blocksHref={orderId ? `/invitations/create/${orderId}/blocks` : null}
            eventType={eventType}
          />
        </div>

        {/* Center, Live canvas */}
        <StudioCanvas
          device={device}
          design={previewDesign}
          event={event}
          message={message}
          musicSelection={musicSelection}
          galleryUrls={galleryUrls}
          catalogSlug={catalogSlug}
        />

        {/* Right, Properties (desktop sidebar + mobile sheet) */}
        <div
          className={
            mobileSheet === "props"
              ? "fixed inset-x-0 bottom-0 z-[71] flex h-[78dvh] flex-col overflow-hidden rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl lg:static lg:z-auto lg:h-auto lg:rounded-none lg:border-0 lg:shadow-none"
              : "hidden min-h-0 lg:block"
          }
        >
          {mobileSheet === "props" && (
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2 lg:hidden">
              <p className="text-sm font-semibold">{t("istudio.properties")}</p>
              <Button type="button" size="sm" variant="ghost" onClick={() => setMobileSheet(null)}>
                {t("istudio.done")}
              </Button>
            </div>
          )}
          <StudioPropertiesPanel
            category={propCategory}
            onCategoryChange={setPropCategory}
            selectedSceneLabel={activeScene?.title ?? null}
          >
            {propCategory === "template" && (
              <>
                {pagedThemeIds.length > 0 && (
                  <PropSection
                    title={t("istudio.theme_studio")}
                    icon={<Palette className="h-4 w-4 text-[#D4A63A]" />}
                    accent
                  >
                    <p className="text-xs text-slate-500">{t("istudio.theme_lede")}</p>
                    <div className="flex flex-wrap gap-2">
                      {pagedThemeIds.map((id) => {
                        const theme = getInvitationTheme(id);
                        if (!theme) return null;
                        const active = design.themeId === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onChange(applyThemeToDesign(design, theme))}
                            aria-pressed={active}
                            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                              active
                                ? "border-[#D4A63A] ring-1 ring-[#D4A63A] bg-[#D4A63A]/10 text-[#0F172A]"
                                : "border-slate-200 text-slate-600 hover:border-[#D4A63A]/60"
                            }`}
                          >
                            <span
                              aria-hidden
                              className="inline-block h-4 w-4 rounded-full border border-slate-300"
                              style={{
                                background: `linear-gradient(135deg, ${theme.color.surface} 50%, ${theme.color.accent} 50%)`,
                              }}
                            />
                            {theme.name}
                          </button>
                        );
                      })}
                    </div>
                  </PropSection>
                )}

                <PropSection
                  title={t("istudio.template_reveal")}
                  icon={<Layout className="h-4 w-4 text-[#0B8A83]" />}
                >
                  <div className="grid gap-2">
                    {templatePresets.map((p) => (
                      <button
                        key={p.slug}
                        type="button"
                        onClick={() => applyPreset(p.slug)}
                        className={`rounded-xl border p-2.5 text-left transition-all hover:border-[#0B8A83] ${
                          design.layout === p.slug
                            ? "border-[#0B8A83] bg-[#0B8A83]/5 ring-1 ring-[#0B8A83]"
                            : "border-slate-200"
                        }`}
                      >
                        <div
                          className={`mb-1.5 h-8 rounded-lg bg-gradient-to-br ${p.preview.gradient}`}
                        />
                        <p className="text-sm font-medium">{p.name}</p>
                        <p className="text-[11px] text-slate-500 line-clamp-2">{localizeCinematicTagline(p.description, t)}</p>
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <Label>{t("istudio.opening")}</Label>
                    <Select
                      value={activeOpening}
                      onValueChange={(v) => setOpeningExperience(v as OpeningExperienceId)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        {OPENING_CATEGORIES.map((cat) => {
                          const items = filterOpeningsForEventType(
                            OPENING_EXPERIENCES.filter((e) => e.category === cat),
                            eventType
                          );
                          if (items.length === 0) return null;
                          return (
                            <div key={cat}>
                              <p className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                {t(`istudio.cat_${cat}`)}
                              </p>
                              {items.map((o) => (
                                <SelectItem key={o.id} value={o.id}>
                                  {o.label}
                                </SelectItem>
                              ))}
                            </div>
                          );
                        })}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-slate-500">
                      {OPENING_EXPERIENCES.find((o) => o.id === activeOpening)?.description}
                    </p>
                  </div>
                </PropSection>
              </>
            )}

            {propCategory === "experience" && (
              <>
                {activeScene && (
                  <PropSection
                    title={t("istudio.scene_prefix", { title: localizeStudioSceneTitle(activeScene.title, t) })}
                    icon={<Layers className="h-4 w-4 text-[#0B8A83]" />}
                    accent
                  >
                    <div className="space-y-1">
                      <Label>{t("istudio.section_title")}</Label>
                      <Input
                        value={activeScene.title}
                        onChange={(e) => patchActiveScene({ title: e.target.value })}
                      />
                    </div>
                    {activeScene.tabId === "custom" ? (
                      <div className="space-y-1">
                        <Label>{t("istudio.section_body")}</Label>
                        <Textarea
                          value={activeScene.body ?? ""}
                          onChange={(e) => patchActiveScene({ body: e.target.value })}
                          rows={4}
                          placeholder={t("istudio.section_body_ph")}
                        />
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">{t("istudio.scene_content_lede")}</p>
                    )}
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                      <input
                        type="checkbox"
                        checked={activeScene.visible !== false}
                        disabled={activeScene.tabId === "invitation"}
                        onChange={() =>
                          handleScenesChange(toggleSceneVisibility(scenes, activeScene.id))
                        }
                        className="rounded border-slate-300"
                      />
                      {t("istudio.visible_guests")}
                    </label>
                  </PropSection>
                )}
                <PropSection
                  title={t("istudio.dna_title")}
                  icon={<Layers className="h-4 w-4 text-[#0B8A83]" />}
                  accent
                >
                  <p className="text-xs text-slate-600">
                    {t("istudio.dna_lede")}
                    {dna ? (
                      <span className="mt-1 block font-medium text-[#0B8A83]">
                        {t("istudio.dna_active", {
                          name: `${collections.find((c) => c.id === dna.collectionId)?.label ??
                            dna.collectionId} · ${formatHeroLayoutLabel(dna.heroLayout)}`,
                        })}
                      </span>
                    ) : null}
                  </p>
                  <div className="grid gap-3">
                    <div className="space-y-1">
                      <Label>{t("istudio.collection")}</Label>
                      <Select
                        value={experience.collectionId ?? dna.collectionId ?? ""}
                        onValueChange={(v) =>
                          patchExperience({
                            collectionId: v as typeof experience.collectionId,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={t("istudio.collection")} />
                        </SelectTrigger>
                        <SelectContent className="max-h-60">
                          {collections.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t("istudio.hero_layout")}</Label>
                      <Select
                        value={experience.heroLayout ?? dna.heroLayout ?? "classic-centered"}
                        onValueChange={(v) =>
                          patchExperience({ heroLayout: v as HeroLayoutId })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="max-h-60">
                          {HERO_LAYOUTS.map((id) => (
                            <SelectItem key={id} value={id}>
                              {formatHeroLayoutLabel(id)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t("istudio.type_pack")}</Label>
                      <Select
                        value={
                          (experience.typographyPackId as TypographyCategoryId) ??
                          dna.typographyPackId ??
                          "classic"
                        }
                        onValueChange={(v) => applyTypographyPack(v as TypographyCategoryId)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="max-h-60">
                          {TYPOGRAPHY_PACKS.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t("istudio.atmosphere")}</Label>
                      <Select
                        value={
                          (experience.backgroundPackId as BackgroundTypeId) ??
                          dna.backgroundPackId ??
                          "static"
                        }
                        onValueChange={(v) => applyBackgroundPack(v as BackgroundTypeId)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="max-h-60">
                          {BACKGROUND_PACKS.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t("istudio.pacing")}</Label>
                      <Select
                        value={experience.pacing ?? dna.pacing ?? "medium"}
                        onValueChange={(v) =>
                          patchExperience({ pacing: v as ExperiencePacing })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PACING_OPTIONS.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {t(p.labelKey)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={applyExperienceDNAFromTemplate}
                  >
                    {t("istudio.reset_dna")}
                  </Button>
                </PropSection>

                <PropSection
                  title={t("istudio.experience_theme")}
                  icon={<Sparkles className="h-4 w-4 text-[#D4A63A]" />}
                >
                  <div className="space-y-1">
                    <Label>{t("istudio.theme_generator")}</Label>
                    <Select
                      value={experience.themePresetId ?? ""}
                      onValueChange={(v) => {
                        const preset = EXPERIENCE_THEME_PRESETS.find((p) => p.id === v);
                        if (!preset) return;
                        onChange(
                          enrichDesignWithExperienceDNA({
                            ...design,
                            colors: preset.colors,
                            experience: {
                              ...experience,
                              ...preset.experience,
                              themePresetId: preset.id,
                              openingExperience: preset.openingExperience,
                            },
                            studio: {
                              ...studio,
                              revealMode: mapOpeningToLegacyRevealMode(
                                preset.openingExperience
                              ),
                            },
                          })
                        );
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t("istudio.choose_theme")} />
                      </SelectTrigger>
                      <SelectContent>
                        {EXPERIENCE_THEME_PRESETS.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </PropSection>

                <PropSection
                  title={t("istudio.cinematic_intro")}
                  icon={<Sparkles className="h-4 w-4 text-[#0B8A83]" />}
                >
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={experience.introEnabled ?? true}
                      onChange={(e) =>
                        patchExperience({ introEnabled: e.target.checked })
                      }
                      className="rounded border-slate-300"
                    />
                    {t("istudio.show_logo_intro")}
                  </label>
                  <div className="grid gap-3">
                    <div className="space-y-1">
                      <Label>{t("istudio.intro_duration")}</Label>
                      <Select
                        value={String(experience.introDurationSec ?? 3)}
                        onValueChange={(v) =>
                          patchExperience({
                            introDurationSec: parseFloat(
                              v
                            ) as EventExperienceConfig["introDurationSec"],
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {INTRO_DURATION_OPTIONS.map((d) => (
                            <SelectItem key={d} value={String(d)}>
                              {t("istudio.seconds", { n: d })}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t("istudio.intro_style")}</Label>
                      <Select
                        value={experience.introVariant ?? "auto"}
                        onValueChange={(v) =>
                          patchExperience({
                            introVariant:
                              v === "auto"
                                ? undefined
                                : (v as EventExperienceConfig["introVariant"]),
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="auto">{t("istudio.intro_auto")}</SelectItem>
                          {INTRO_VARIANT_OPTIONS.map((v) => (
                            <SelectItem key={v.id} value={v.id}>
                              {v.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </PropSection>

                <PropSection
                  title={t("istudio.living_env")}
                  icon={<Wind className="h-4 w-4 text-[#0B8A83]" />}
                >
                  <div className="space-y-1">
                    <Label>{t("istudio.particles")}</Label>
                    <Select
                      value={experience.environment ?? "none"}
                      onValueChange={(v) =>
                        patchExperience({
                          environment: v as EventExperienceConfig["environment"],
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ENVIRONMENT_PRESETS.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>{t("istudio.particle_density")}</Label>
                    <Select
                      value={experience.environmentIntensity ?? "medium"}
                      onValueChange={(v) =>
                        patchExperience({
                          environmentIntensity:
                            v as EventExperienceConfig["environmentIntensity"],
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t("istudio.density_none")}</SelectItem>
                        <SelectItem value="light">{t("istudio.density_light")}</SelectItem>
                        <SelectItem value="medium">{t("istudio.density_medium")}</SelectItem>
                        <SelectItem value="heavy">{t("istudio.density_heavy")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>{t("istudio.hub_nav")}</Label>
                    <Select
                      value={experience.hubMode ?? "scroll"}
                      onValueChange={(v) =>
                        patchExperience({ hubMode: v as EventExperienceConfig["hubMode"] })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="scroll">{t("istudio.hub_scroll")}</SelectItem>
                        <SelectItem value="tabs">{t("istudio.hub_tabs")}</SelectItem>
                        <SelectItem value="journey">{t("istudio.hub_journey")}</SelectItem>
                        <SelectItem value="storybook">{t("istudio.hub_storybook")}</SelectItem>
                        {(design.theme || design.blueprintId) && (
                          <SelectItem value="paged">{t("istudio.hub_paged")}</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>{t("istudio.countdown_style")}</Label>
                    <Select
                      value={experience.countdownStyle ?? "classic"}
                      onValueChange={(v) =>
                        patchExperience({
                          countdownStyle: v as EventExperienceConfig["countdownStyle"],
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="classic">{t("istudio.count_classic")}</SelectItem>
                        <SelectItem value="flip">{t("istudio.count_flip")}</SelectItem>
                        <SelectItem value="luxury">{t("istudio.count_luxury")}</SelectItem>
                        <SelectItem value="ring">{t("istudio.count_ring")}</SelectItem>
                        <SelectItem value="circular">{t("istudio.count_circular")}</SelectItem>
                        <SelectItem value="minimal">{t("istudio.count_minimal")}</SelectItem>
                        <SelectItem value="glass">{t("istudio.count_glass")}</SelectItem>
                        <SelectItem value="gold-royal">{t("istudio.count_gold")}</SelectItem>
                        <SelectItem value="card-3d">{t("istudio.count_3d")}</SelectItem>
                        <SelectItem value="linen">{t("istudio.count_linen")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </PropSection>
              </>
            )}

            {propCategory === "look" && (
              <>
                <StudioLayersPanel
                  layers={mergeLayers(
                    experience.layerOrder as StudioLayerId[] | undefined,
                    experience.hiddenLayers as StudioLayerId[] | undefined
                  )}
                  snapGuideId={experience.snapGuideId}
                  onLayersChange={(layers: StudioLayer[]) => {
                    const { layerOrder, hiddenLayers } = layersToOrderAndHidden(layers);
                    patchExperience({
                      layerOrder,
                      hiddenLayers,
                      experienceCustomized: true,
                    });
                  }}
                  onSnapGuideChange={(id) =>
                    patchExperience({
                      snapGuideId: id === "none" ? undefined : (id as SnapGuideId),
                      experienceCustomized: true,
                    })
                  }
                />

                <PropSection
                  title={t("istudio.colors")}
                  icon={<Palette className="h-4 w-4 text-[#0B8A83]" />}
                >
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      ["primary", "secondary", "accent", "background", "text"] as const
                    ).map((key) => (
                      <div key={key} className="space-y-1">
                        <Label className="text-xs">{t(`istudio.color_${key}`)}</Label>
                        <div className="flex gap-2">
                          <input
                            type="color"
                            value={design.colors[key]}
                            onChange={(e) => patchColors(key, e.target.value)}
                            className="h-9 w-10 cursor-pointer rounded"
                          />
                          <Input
                            value={design.colors[key]}
                            onChange={(e) => patchColors(key, e.target.value)}
                            className="flex-1 text-xs"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </PropSection>

                <PropSection
                  title={t("istudio.frame_ornament")}
                  icon={<Sparkles className="h-4 w-4 text-[#0B8A83]" />}
                >
                  <div className="space-y-1">
                    <Label>{t("istudio.decorative_frame")}</Label>
                    <Select
                      value={design.ornament ?? "none"}
                      onValueChange={(v) =>
                        onChange({
                          ...design,
                          ornament: v as InvitationDesignConfig["ornament"],
                          experience: { ...experience, experienceCustomized: true },
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ORNAMENT_OPTIONS.map((o) => (
                          <SelectItem key={o.id} value={o.id}>
                            {t(o.labelKey)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </PropSection>

                <PropSection
                  title={t("istudio.font_pairing")}
                  icon={<Type className="h-4 w-4 text-[#0B8A83]" />}
                >
                  <p className="text-[11px] text-slate-500">{t("istudio.font_pairing_lede")}</p>
                  <div className="grid gap-2.5">
                    {INVITATION_FONT_PRESETS.map((preset) => {
                      const isActive = (design.fonts?.presetId ?? "with-gratitude") === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyFontPreset(preset)}
                          className={cn(
                            "rounded-lg border px-3 py-2.5 text-left transition-colors",
                            isActive
                              ? "border-[#0B8A83] bg-[#0B8A83]/5 ring-1 ring-[#0B8A83]/40"
                              : "border-slate-200 bg-white hover:border-[#0B8A83]/50"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-[10px] uppercase tracking-[0.28em] text-slate-500"
                              style={{ fontFamily: FONT_STACKS[preset.eyebrowFont] }}
                            >
                              {preset.label}
                            </span>
                            {isActive && (
                              <span className="text-[10px] font-medium text-[#0B8A83]">
                                {t("istudio.applied")}
                              </span>
                            )}
                          </div>
                          <p
                            className="mt-0.5 text-xl leading-none text-[#1f2937]"
                            style={{ fontFamily: FONT_STACKS[preset.scriptFont] }}
                          >
                            {t("istudio.thank_you_preview")}
                          </p>
                          <p
                            className="mt-1 text-xs leading-snug text-slate-600"
                            style={{ fontFamily: FONT_STACKS[preset.bodyFont] }}
                          >
                            {preset.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </PropSection>

                <PropSection
                  title={t("istudio.typography")}
                  icon={<Type className="h-4 w-4 text-[#0B8A83]" />}
                >
                  <p className="text-[11px] text-slate-500">{t("istudio.typography_lede")}</p>
                  <div className="grid gap-3">
                    {(["heading", "script", "body"] as const).map((role) => (
                      <div key={role} className="space-y-1">
                        <Label className="text-xs">{t(`istudio.${role}`)}</Label>
                        <Select
                          value={design.fonts?.[role] ?? "cormorant"}
                          onValueChange={(v) =>
                            onChange({
                              ...design,
                              fonts: { ...design.fonts, [role]: v, presetId: undefined },
                              experience: { ...experience, experienceCustomized: true },
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {INVITE_FONT_OPTIONS.map((f) => (
                              <SelectItem key={f.id} value={f.id}>
                                <span style={{ fontFamily: FONT_STACKS[f.id as FontId] }}>{f.label}</span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <Label className="text-xs">{t("istudio.heading")}</Label>
                      <Input
                        type="number"
                        value={studio.headingSize ?? 28}
                        onChange={(e) =>
                          patchStudio({ headingSize: parseInt(e.target.value) })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-xs">{t("istudio.script")}</Label>
                      <Input
                        type="number"
                        value={studio.scriptSize ?? 22}
                        onChange={(e) =>
                          patchStudio({ scriptSize: parseInt(e.target.value) })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-xs">{t("istudio.body")}</Label>
                      <Input
                        type="number"
                        value={studio.bodySize ?? 14}
                        onChange={(e) =>
                          patchStudio({ bodySize: parseInt(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                </PropSection>
              </>
            )}

            {propCategory === "motion" && (
              <PropSection
                title={t("istudio.motion_outro")}
                icon={<Sparkles className="h-4 w-4 text-[#D4A63A]" />}
              >
                <div className="space-y-1">
                  <Label>{t("istudio.photo_animation")}</Label>
                  <Select
                    value={design.animation ?? "fade"}
                    onValueChange={(v) =>
                      patchDesign({ animation: v as typeof design.animation })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ANIMATION_OPTIONS.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {t(o.labelKey)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>{t("istudio.parallax")}</Label>
                  <Select
                    value={experience.parallaxIntensity ?? (design.animation === "parallax" ? "moderate" : "none")}
                    onValueChange={(v) => {
                      const intensity = v as import("@/lib/experience/experience-types").StudioParallaxIntensity;
                      onChange({
                        ...design,
                        animation:
                          intensity === "none"
                            ? design.animation === "parallax"
                              ? "fade"
                              : design.animation
                            : "parallax",
                        experience: {
                          ...experience,
                          parallaxIntensity: intensity,
                          experienceCustomized: true,
                        },
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t("istudio.none")}</SelectItem>
                      <SelectItem value="subtle">{t("istudio.parallax_subtle")}</SelectItem>
                      <SelectItem value="moderate">{t("istudio.parallax_moderate")}</SelectItem>
                      <SelectItem value="cinematic">{t("istudio.parallax_cinematic")}</SelectItem>
                      <SelectItem value="interactive">{t("istudio.parallax_interactive")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>{t("istudio.scene_transitions")}</Label>
                  <Select
                    value={experience.sceneTransition ?? "fade"}
                    onValueChange={(v) =>
                      patchExperience({ sceneTransition: v as SceneTransitionId })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SCENE_TRANSITIONS.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {t(o.labelKey)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>{t("istudio.outro")}</Label>
                  <Select
                    value={experience.outroExperience ?? "thank-you-fade"}
                    onValueChange={(v) =>
                      patchExperience({ outroExperience: v as OutroExperienceId })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {OUTRO_OPTIONS.filter((o) =>
                        !isWeddingEventType(eventType) || WEDDING_ALLOWED_OUTROS.has(o.id)
                      ).map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {t(o.labelKey)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>{t("istudio.thank_you")}</Label>
                  <Textarea
                    rows={4}
                    value={experience.thankYouMessage ?? ""}
                    onChange={(e) =>
                      patchExperience({
                        thankYouMessage: e.target.value,
                        experienceCustomized: true,
                      })
                    }
                    placeholder={t("istudio.thank_you_ph")}
                  />
                  <p className="text-[11px] text-slate-500">{t("istudio.thank_you_lede")}</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-xs">{t("istudio.eyebrow_font")}</Label>
                    <Select
                      value={experience.thankYouEyebrowFontFamily ?? "cormorant"}
                      onValueChange={(v) =>
                        patchExperience({
                          thankYouEyebrowFontFamily: v,
                          experienceCustomized: true,
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {THANK_YOU_FONT_OPTIONS.map((o) => (
                          <SelectItem key={o.id} value={o.id}>
                            <span style={{ fontFamily: FONT_STACKS[o.id] }}>{o.label}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">{t("istudio.script_font")}</Label>
                    <Select
                      value={experience.thankYouScriptFontFamily ?? "great-vibes"}
                      onValueChange={(v) =>
                        patchExperience({
                          thankYouScriptFontFamily: v,
                          experienceCustomized: true,
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {THANK_YOU_FONT_OPTIONS.map((o) => (
                          <SelectItem key={o.id} value={o.id}>
                            <span style={{ fontFamily: FONT_STACKS[o.id] }}>{o.label}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">{t("istudio.body_font")}</Label>
                    <Select
                      value={experience.thankYouFontFamily ?? "cormorant"}
                      onValueChange={(v) =>
                        patchExperience({
                          thankYouFontFamily: v,
                          experienceCustomized: true,
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {THANK_YOU_FONT_OPTIONS.map((o) => (
                          <SelectItem key={o.id} value={o.id}>
                            <span style={{ fontFamily: FONT_STACKS[o.id] }}>{o.label}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1">
                  <p
                    className="text-[10px] uppercase tracking-[0.32em] text-slate-500"
                    style={{
                      fontFamily: resolveThankYouFontStack(
                        experience.thankYouEyebrowFontFamily ?? "cormorant"
                      ),
                    }}
                  >
                    {t("istudio.with_gratitude")}
                  </p>
                  <p
                    className="text-2xl leading-none text-[#5C3D2E]"
                    style={{
                      fontFamily: resolveThankYouFontStack(
                        experience.thankYouScriptFontFamily ?? "great-vibes"
                      ),
                    }}
                  >
                    {t("istudio.thank_you_preview")}
                  </p>
                  {experience.thankYouMessage?.trim() ? (
                    <p
                      className="mt-2 rounded-lg border border-slate-200 bg-[#FAF8F4] px-3 py-2.5 text-sm leading-relaxed text-[#5C3D2E] whitespace-pre-line"
                      style={{
                        fontFamily: resolveThankYouFontStack(
                          experience.thankYouFontFamily
                        ),
                      }}
                    >
                      {experience.thankYouMessage}
                    </p>
                  ) : null}
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={experience.enableRevealSounds ?? false}
                    onChange={(e) =>
                      patchExperience({ enableRevealSounds: e.target.checked })
                    }
                    className="rounded border-slate-300"
                  />
                  {t("istudio.sound_effects")}
                </label>
              </PropSection>
            )}

            {propCategory === "buttons" && (
              <PropSection
                title={t("istudio.buttons_rsvp")}
                icon={<MousePointer className="h-4 w-4 text-[#0B8A83]" />}
              >
                <div className="space-y-1">
                  <Label>{t("istudio.button_style")}</Label>
                  <Select
                    value={studio.buttonStyle ?? "gold"}
                    onValueChange={(v) =>
                      patchStudio({ buttonStyle: v as typeof studio.buttonStyle })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EXTENDED_BUTTON_STYLES.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>{t("istudio.button_position")}</Label>
                  <Select
                    value={studio.buttonPosition ?? "center"}
                    onValueChange={(v) =>
                      patchStudio({
                        buttonPosition: v as typeof studio.buttonPosition,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BUTTON_POSITION_OPTIONS.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>{t("istudio.rsvp_label")}</Label>
                  <Input
                    value={studio.rsvpLabel ?? "RSVP Now"}
                    onChange={(e) => patchStudio({ rsvpLabel: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <p className="text-[11px] text-slate-500">{t("istudio.actions_lede")}</p>
                  {(
                    [
                      ["primary", "istudio.action_primary"],
                      ["secondary", "istudio.action_secondary"],
                      ["tertiary", "istudio.action_tertiary"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className="space-y-1">
                      <Label className="text-xs">{t(label)}</Label>
                      <Select
                        value={experience.buttonActions?.[key] ?? (key === "primary" ? "rsvp" : key === "secondary" ? "calendar" : "share")}
                        onValueChange={(v) =>
                          patchExperience({
                            buttonActions: {
                              ...experience.buttonActions,
                              [key]: v as import("@/lib/experience/experience-types").StudioButtonActionId,
                            },
                            experienceCustomized: true,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STUDIO_BUTTON_ACTION_OPTIONS.map((o) => (
                            <SelectItem key={o.id} value={o.id}>
                              {o.label}
                              {o.registryKey ? ` · ${o.registryKey}` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
                <div className="space-y-1">
                  <Label>{t("istudio.secondary_label")}</Label>
                  <Input
                    value={studio.secondaryLabel ?? ""}
                    onChange={(e) => patchStudio({ secondaryLabel: e.target.value })}
                    placeholder={t("istudio.calendar_ph")}
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t("istudio.intro_line")}</Label>
                  <Input
                    value={design.introText ?? ""}
                    onChange={(e) => patchDesign({ introText: e.target.value })}
                    placeholder={introLinePlaceholderForEventType(eventType)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t("istudio.slideshow_style")}</Label>
                  <Select
                    value={(experience.slideshowStyle as SlideshowStyleId) ?? "fade-carousel"}
                    onValueChange={(v) =>
                      patchExperience({ slideshowStyle: v as SlideshowStyleId })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SLIDESHOW_STYLE_OPTIONS.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={studio.fullScreen ?? true}
                    onChange={(e) => patchStudio({ fullScreen: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  {t("istudio.fullscreen")}
                </label>
                {design.layout === "traditional-marriage-ceremony" && (
                  <VisionBoardStudioPanel
                    value={studio.visionBoard}
                    onChange={(visionBoard) => patchStudio({ visionBoard })}
                  />
                )}
                {design.layout === "forever-afaris-wedding" && (
                  <WeddingBoardStudioPanel
                    value={studio.weddingBoard}
                    onChange={(weddingBoard) =>
                      onChange({
                        ...design,
                        studio: { ...studio, weddingBoard },
                        // The board carries the ceremony itself (envelope paper,
                        // wax, gate), claim the design so the catalog SKU never
                        // reinstates its own opening over the host's.
                        experience: { ...experience, experienceCustomized: true },
                      })
                    }
                  />
                )}
                {design.layout === "luxury-fashion-flagship" && (
                  <FashionHouseStudioPanel
                    value={experience.fashionHouse}
                    orderId={orderId}
                    galleryUrls={galleryUrls}
                    onGalleryChange={onGalleryChange}
                    storeFilmUrl={
                      (design.media?.find((m) => m.role === "hero" && m.type === "video")?.url ??
                        experience.fashionHouse?.filmUrl) ||
                      null
                    }
                    storePosterUrl={
                      design.media?.find((m) => m.role === "hero")?.posterUrl ??
                      experience.fashionHouse?.filmPosterUrl ??
                      null
                    }
                    onStoreFilm={({ url, posterUrl }) => {
                      const withHero = syncDesignMediaHero(design, url, "video", {
                        posterUrl,
                        name: "Store preview film",
                      });
                      onChange({
                        ...withHero,
                        experience: {
                          ...experience,
                          fashionHouse: mergeFashionHouse(experience.fashionHouse, {
                            filmUrl: url,
                            filmPosterUrl: posterUrl ?? experience.fashionHouse?.filmPosterUrl ?? null,
                          }),
                          experienceCustomized: true,
                        },
                      });
                    }}
                    onClearStoreFilm={() => {
                      const cleared = syncDesignMediaHero(design, null);
                      onChange({
                        ...cleared,
                        experience: {
                          ...experience,
                          fashionHouse: mergeFashionHouse(experience.fashionHouse, {
                            filmUrl: null,
                            filmPosterUrl: null,
                          }),
                          experienceCustomized: true,
                        },
                      });
                    }}
                    viralFooterEnabled={experience.viralFooterEnabled === true}
                    onViralFooterChange={(viralFooterEnabled) =>
                      patchExperience({ viralFooterEnabled, experienceCustomized: true })
                    }
                    onChange={(fashionHouse) =>
                      patchExperience({ fashionHouse, experienceCustomized: true })
                    }
                  />
                )}
                {isAureliaEditorialLayout(design.layout) && (
                  <AureliaEditorialStudioPanel
                    value={experience.aureliaWedding}
                    layout={design.layout}
                    galleryUrls={galleryUrls}
                    onGalleryChange={onGalleryChange}
                    orderId={orderId}
                    onChange={(aureliaWedding) =>
                      patchExperience({ aureliaWedding, experienceCustomized: true })
                    }
                  />
                )}
              </PropSection>
            )}

            {propCategory === "music" && (
              <PropSection
                title={t("istudio.background_music")}
                icon={<Music className="h-4 w-4 text-[#0B8A83]" />}
              >
                {(featureFlags.audioLibrary || featureFlags.audioUpload) && onMusicChange ? (
                  <>
                    <p className="text-xs text-slate-500">{t("istudio.music_lede")}</p>
                    <MusicPreferenceEditor
                      value={musicSelection ?? null}
                      onChange={onMusicChange}
                      eventType={eventType}
                    />
                  </>
                ) : (
                  <p className="text-xs text-slate-500">{t("istudio.music_disabled")}</p>
                )}
              </PropSection>
            )}
          </StudioPropertiesPanel>
        </div>
      </div>

      {/* Mobile: open sheets for scenes / assets / properties */}
      <div className="flex gap-2 border-t border-slate-200 bg-white p-2 lg:hidden">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="flex-1"
          onClick={() => {
            setLeftTab("scenes");
            setMobileSheet("scenes");
          }}
        >
          {t("istudio.scenes")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="flex-1"
          onClick={() => {
            setLeftTab("assets");
            setMobileSheet("assets");
          }}
        >
          {t("istudio.assets")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="flex-1"
          onClick={() => setMobileSheet("props")}
        >
          {t("istudio.edit")}
        </Button>
      </div>

      {(mobileSheet === "scenes" || mobileSheet === "assets") && (
        <div
          className="fixed inset-0 z-[70] flex flex-col justify-end bg-black/40 lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            className="flex-1"
            aria-label={t("istudio.close_panel")}
            onClick={() => setMobileSheet(null)}
          />
          <div className="max-h-[78dvh] overflow-hidden rounded-t-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <p className="text-sm font-semibold text-[#0F172A]">
                {mobileSheet === "assets" ? t("istudio.assets") : t("istudio.scenes")}
              </p>
              <Button type="button" size="sm" variant="ghost" onClick={() => setMobileSheet(null)}>
                {t("istudio.done")}
              </Button>
            </div>
            <div className="max-h-[calc(78dvh-3.25rem)] overflow-y-auto">
              <div className="h-[min(70dvh,520px)]">
                <StudioScenesPanel
                  scenes={scenes}
                  selectedSceneId={activeScene?.id ?? null}
                  onSelectScene={(id) => {
                    selectScene(id);
                    setMobileSheet(null);
                  }}
                  onScenesChange={handleScenesChange}
                  leftTab={mobileSheet === "assets" ? "assets" : "scenes"}
                  onLeftTabChange={(t) => {
                    setLeftTab(t);
                    setMobileSheet(t);
                  }}
                  assetsSlot={assetsSlot}
                  blocksHref={orderId ? `/invitations/create/${orderId}/blocks` : null}
                  eventType={eventType}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {mobileSheet === "props" && (
        <button
          type="button"
          className="fixed inset-0 z-[70] bg-black/40 lg:hidden"
          aria-label={t("istudio.close_properties")}
          onClick={() => setMobileSheet(null)}
        />
      )}

      <StudioPublishChecklist
        open={checklistOpen}
        context={checklistCtx}
        onClose={() => setChecklistOpen(false)}
        onContinue={() => void handlePublishContinue()}
        continuing={saving}
      />
    </div>
  );
});
