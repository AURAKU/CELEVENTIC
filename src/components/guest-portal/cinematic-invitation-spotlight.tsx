"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence, type Transition } from "framer-motion";
import { Share2, Check, Clock, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InvitationRsvpPanel } from "@/components/invitation/shared/invitation-rsvp-panel";
import { CountdownDisplay } from "@/components/experience/countdown-display";
import { InvitationGalleryDisplay } from "@/components/invitation/invitation-gallery-display";
import { BrandedQrImage } from "@/components/qr/branded-qr-image";
import { ManualGateCodeReveal } from "@/components/qr/manual-gate-code-reveal";
import { GuestEntryPass } from "@/components/admission/guest-entry-pass";
import { VenueMapEmbed } from "@/components/guest-portal/venue-map-embed";
import { SaveDateCalendarCard } from "@/components/guest-portal/save-date-calendar-card";
import { CalendarActionsMenu } from "@/components/guest-portal/calendar-actions-menu";
import { GuestWishesCard } from "@/components/guest-portal/guest-wishes-card";
import { ParticleEnvironment } from "@/components/experience/particle-environment";
import { useLocale } from "@/components/i18n/locale-provider";
import type { PremiumInviteExperienceProps } from "@/components/invitation-mvp/premium-invite-experience";
import type { EventExperienceConfig, HubTabId } from "@/lib/experience/experience-types";
import { DEFAULT_HUB_TABS } from "@/lib/experience/experience-types";
import { enabledTabsFromScenes } from "@/lib/invitation-studio/studio-scenes";
import { layerZIndexMap } from "@/lib/invitation-studio/studio-layers";
import { parseCoupleNames } from "@/lib/invitation-templates";
import { cn } from "@/lib/utils";
import { INVITE_SECTION_EVENT } from "@/lib/invitation/invite-section";
import { InviteViewportShell } from "@/components/invitation/invite-viewport-shell";
import { UploadedMedia } from "@/components/media/uploaded-media";
import { OutroExperienceOverlay } from "@/components/experience/outro-experience-overlay";
import { ExperienceBackgroundLayer } from "@/components/experience/experience-background-layer";
import { HeroLayoutView } from "@/components/guest-portal/hero-layout-views";
import { getSceneTransitionMotion } from "@/lib/experience/scene-transition-motion";
import { getSlideDurationForLayout, mapExperienceSlideshowStyle } from "@/lib/experience/experience-engine-v2";
import type { SlideshowStyleId as GallerySlideshowStyleId } from "@/lib/invitation/slideshow-styles";
import type { ResolvedGuestAction, InvitationActionKey } from "@/lib/invitation/guest-portal-actions";
import { GuestPortalQuickActions } from "@/components/guest-portal/guest-portal-action-button";
import { resolveThankYouFontStack } from "@/lib/invitation-theme/fonts";
import { GuestHelpChip } from "@/components/celeventic-guide/guest-contextual-help";
import { InviteGuestHelpFab } from "@/components/celeventic-guide/guest-quick-actions";
import { mergeFashionHouse, resolveFashionHouse } from "@/lib/experience/luxury-fashion";
import { useInvitationStaticPreview } from "@/components/invitation/invitation-static-preview";
import { useInvitationDateParts } from "@/lib/invitation/use-invitation-date-parts";

interface CinematicInvitationSpotlightProps extends PremiumInviteExperienceProps {
  backgroundImageUrl?: string | null;
  backgroundVideoUrl?: string | null;
  rsvpRequired?: boolean;
  admissionQrDataUrl?: string | null;
  admissionQrToken?: string | null;
  admissionManualCode?: string | null;
  guestQrToken?: string | null;
  seatLookupUrl?: string | null;
  seatQrDataUrl?: string | null;
  experienceConfig?: EventExperienceConfig;
  embedded?: boolean;
  portalActions?: ResolvedGuestAction[];
  onPortalAction?: (action: ResolvedGuestAction) => void;
  portalActionLoadingKey?: InvitationActionKey | null;
  portalActionError?: string | null;
  onShare?: () => void | Promise<void>;
  shareCopied?: boolean;
}

type SceneDef = {
  id: string;
  durationMs: number;
  content: React.ReactNode;
};

const DEFAULT_SLIDE_MS = 7200;

export function CinematicInvitationSpotlight(props: CinematicInvitationSpotlightProps) {
  const { t, locale } = useLocale();
  const staticPreview = useInvitationStaticPreview();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(staticPreview);
  const [copied, setCopied] = useState(false);

  const localized = props.localizedVersions?.[locale];
  const displayEvent = {
    ...props.event,
    title: localized?.eventTitle ?? props.event.title,
    description: localized?.story ?? props.event.description,
    dressCode: localized?.dressCode ?? props.event.dressCode,
    venueName: localized?.venueName ?? props.event.venueName,
    landmark: localized?.landmark ?? props.event.landmark,
    hostName: localized?.hostName ?? props.event.hostName,
  };

  const fashionHouse = useMemo(
    () =>
      mergeFashionHouse(
        resolveFashionHouse(props.design, {
          hostName: displayEvent.hostName,
          title: displayEvent.title,
          venueName: displayEvent.venueName,
          landmark: displayEvent.landmark,
          mapsLink: props.event.mapsLink,
          startDateRaw: props.event.startDateRaw,
        }),
        props.experienceConfig?.fashionHouse
      ),
    [
      displayEvent.hostName,
      displayEvent.landmark,
      displayEvent.title,
      displayEvent.venueName,
      props.design,
      props.event.mapsLink,
      props.event.startDateRaw,
      props.experienceConfig?.fashionHouse,
    ]
  );

  const { colors, fonts } = props.design;
  const accent = colors?.accent ?? "#0B8A83";
  const secondary = colors?.secondary ?? "#D4A63A";
  const textColor = colors?.text ?? "#F5F0E6";
  const bg = colors?.background ?? "#0a0a0a";
  const { name1, name2 } = parseCoupleNames(displayEvent.title, displayEvent.hostName);
  const dateParts = useInvitationDateParts(props.event.startDateRaw ?? props.event.startDate);
  const environmentId = props.experienceConfig?.environment ?? "none";
  const countdownStyle = props.experienceConfig?.countdownStyle ?? "classic";
  const sceneTransition = props.experienceConfig?.sceneTransition ?? "fade";
  const transitionMotion = getSceneTransitionMotion(sceneTransition);
  const heroLayout = props.experienceConfig?.heroLayout ?? "classic-centered";
  const outroId = props.experienceConfig?.outroExperience ?? "none";
  const gallerySlideshowStyle: GallerySlideshowStyleId = mapExperienceSlideshowStyle(
    props.experienceConfig?.slideshowStyle
  );
  const slideMs = getSlideDurationForLayout(props.design.layout ?? "classic-gold") ?? DEFAULT_SLIDE_MS;
  const buttonStyle = props.design.studio?.buttonStyle;
  const hubTabs = useMemo((): HubTabId[] => {
    const exp = props.experienceConfig;
    if (exp?.scenes?.length) return enabledTabsFromScenes(exp.scenes);
    return exp?.enabledTabs ?? DEFAULT_HUB_TABS;
  }, [props.experienceConfig]);
  const showRsvp = props.rsvpRequired !== false && hubTabs.includes("rsvp");
  const hiddenLayers = useMemo(
    () => new Set(props.experienceConfig?.hiddenLayers ?? []),
    [props.experienceConfig?.hiddenLayers]
  );
  const layerZ = useMemo(
    () => layerZIndexMap(props.experienceConfig?.layerOrder),
    [props.experienceConfig?.layerOrder]
  );

  const galleryItems = useMemo(
    () =>
      (props.galleryUrls ?? []).map((url, i) => ({
        id: `g-${i}`,
        url,
        type: (/\.(mp4|webm|mov)(\?|$)/i.test(url) ? "video" : "image") as "image" | "video",
      })),
    [props.galleryUrls]
  );

  const shareUrl = typeof window !== "undefined" ? window.location.href : "";

  const handleShare = useCallback(async () => {
    if (props.onShare) {
      await props.onShare();
      return;
    }
    if (navigator.share) {
      await navigator.share({ title: displayEvent.title, url: shareUrl });
    } else {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [displayEvent.title, shareUrl, props.onShare]);

  const renderHeroContent = () => (
    <HeroLayoutView
      layoutId={heroLayout}
      name1={name1}
      name2={name2}
      intro={props.design.introText ?? t("invite.you_are_invited")}
      dateLine={`${String(dateParts.day).padStart(2, "0")} · ${dateParts.monthShort.toUpperCase()} · ${dateParts.year}`}
      time={dateParts.time}
      colors={colors}
      fonts={fonts}
    />
  );

  const scenes = useMemo(() => {
    const list: SceneDef[] = [];

    list.push({
      id: "hero",
      durationMs: slideMs,
      content: renderHeroContent(),
    });

    if (props.guestName) {
      list.push({
        id: "welcome",
        durationMs: slideMs,
        content: (
          <div className="text-center px-8 max-w-md mx-auto">
            <p className="text-xs uppercase tracking-[0.35em] mb-4" style={{ color: accent }}>
              {t("invite.welcome_kicker")}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold" style={{ color: colors?.primary ?? textColor }}>
              {t("invite.welcome", { name: props.guestName })}
            </h2>
            <p className="mt-4 text-sm inv-muted-on-dark">{t("invite.hosted_by", { name: displayEvent.hostName })}</p>
          </div>
        ),
      });
    }

    if (hubTabs.includes("countdown") && !hiddenLayers.has("countdown")) {
    list.push({
      id: "countdown",
      durationMs: slideMs,
      content: (
        <div className="px-6 inv-3d-scene">
          <CountdownDisplay
            targetIso={props.event.startDateRaw ?? props.event.startDate}
            label={t("invite.countdown")}
            begunLabel={t("invite.celebration_begun")}
            style={countdownStyle}
          />
        </div>
      ),
    });
    }

    if (props.event.startDateRaw) {
      list.push({
        id: "save-date",
        durationMs: slideMs + 1500,
        content: (
          <SaveDateCalendarCard
            accentColor={accent}
            secondaryColor={secondary}
            layout={props.design.layout}
            collectionId={props.experienceConfig?.collectionId}
            event={{
              title: displayEvent.title,
              startDateRaw: props.event.startDateRaw,
              venue: [displayEvent.venueName, displayEvent.landmark].filter(Boolean).join(" · ") || undefined,
              description: displayEvent.description ?? undefined,
            }}
          />
        ),
      });
    }

    if (hubTabs.includes("story") && displayEvent.description) {
      list.push({
        id: "story",
        durationMs: slideMs + 2000,
        content: (
          <div className="max-w-md mx-auto px-8 text-center">
            <p className="text-xs uppercase tracking-[0.35em] mb-4" style={{ color: accent }}>
              {t("invite.our_story")}
            </p>
            <p className="text-base sm:text-lg leading-relaxed inv-caption-on-dark whitespace-pre-line font-[family-name:var(--font-cormorant)] italic">
              {displayEvent.description}
            </p>
          </div>
        ),
      });
    }

    if (hubTabs.includes("venue") && (displayEvent.venueName || displayEvent.landmark)) {
      list.push({
        id: "venue",
        durationMs: slideMs + 2000,
        content: (
          <div className="max-w-md mx-auto px-4 space-y-5 w-full">
            <div className="text-center space-y-5">
              <p className="text-xs uppercase tracking-[0.35em]" style={{ color: accent }}>
                Venue
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: colors?.primary ?? textColor }}>
                {displayEvent.venueName}
              </h2>
              {displayEvent.landmark && <p className="text-sm inv-muted-on-dark">{displayEvent.landmark}</p>}
              <p className="flex items-center justify-center gap-2 text-sm inv-caption-on-dark">
                <Clock className="h-4 w-4" style={{ color: secondary }} />
                {displayEvent.startDate}
              </p>
            </div>
            <VenueMapEmbed
              mapsLink={props.event.mapsLink}
              venueName={displayEvent.venueName}
              landmark={displayEvent.landmark}
              accentColor={accent}
            />
          </div>
        ),
      });
    }

    if (hubTabs.includes("gallery") && galleryItems.length > 0) {
      list.push({
        id: "gallery",
        durationMs: slideMs + 4000,
        content: (
          <div className="w-full max-w-lg mx-auto px-6">
            <InvitationGalleryDisplay
              items={galleryItems}
              interactive
              settings={{ style: gallerySlideshowStyle, autoplay: false, slideDurationSec: 4 }}
              className="rounded-2xl overflow-hidden shadow-2xl"
            />
          </div>
        ),
      });
    }

    list.push({
      id: "wishes",
      durationMs: slideMs,
      content: (
        <div className="max-w-md mx-auto px-6 w-full">
          <GuestWishesCard
            eventId={props.eventId}
            invitationId={props.invitation.id}
            guestId={props.guestId}
            guestName={props.guestName}
            inviteLink={props.invitation.uniqueLink}
            accentColor={accent}
            memoryVaultEnabled={props.memoryVaultEnabled}
            variant="dark"
            layout={props.design.layout}
            colors={props.design.colors}
            houseName={fashionHouse.houseName}
            houseLogoUrl={fashionHouse.logoUrl}
            fashionHouse={fashionHouse}
          />
        </div>
      ),
    });

    if (hubTabs.includes("gifts") && props.giftUrl) {
      list.push({
        id: "gifts",
        durationMs: slideMs,
        content: (
          <div className="max-w-sm mx-auto px-6 w-full text-center space-y-3">
            <p className="text-xs uppercase tracking-[0.35em]" style={{ color: accent }}>
              {props.giftTitle ?? t("invite.send_gift")}
            </p>
            <Button variant="outline" size="sm" asChild className="border-white/30 text-white hover:bg-white/10">
              <a href={props.giftUrl} target="_blank" rel="noopener noreferrer">
                {props.giftCtaLabel ?? t("invite.send_gift")}
              </a>
            </Button>
          </div>
        ),
      });
    }

    if (showRsvp) {
      list.push({
        id: "rsvp",
        durationMs: slideMs + 3000,
        content: (
          <div className="w-full max-w-md mx-auto px-6">
            <p className="text-center text-xs uppercase tracking-[0.35em] mb-3" style={{ color: accent }}>
              {t("rsvp.title")}
            </p>
            <div className="flex flex-wrap justify-center gap-2 mb-4">
              <GuestHelpChip topicId="rsvp" tone="dark" />
              <GuestHelpChip topicId="party" tone="dark" />
            </div>
            <div className="rounded-2xl border border-white/15 bg-black/30 backdrop-blur-xl p-6">
              <InvitationRsvpPanel
                invitationId={props.invitation.id}
                guestId={props.guestId}
                guestName={props.guestName}
                partyAllowance={
                  props.partyAllowance ??
                  props.placeCard?.party.allowance ??
                  props.placeCard?.recipient.partySize ??
                  1
                }
                initialRsvpStatus={props.initialRsvpStatus}
                initialAttendingCount={props.initialAttendingCount}
                accentColor={accent}
                variant="dark"
                buttonStyle={props.design.studio?.buttonStyle}
              />
            </div>
          </div>
        ),
      });
    }

    const hasEntryPass = Boolean(props.entryPass);
    const showAdmissionPass = !hasEntryPass && Boolean(props.admissionQrDataUrl);
    const showInviteQr = !hasEntryPass && !showAdmissionPass && Boolean(props.qrDataUrl);
    const showSeatPass = Boolean(props.seatQrDataUrl && props.seatLookupUrl);
    // Entry pass is the single admission surface on cinematic live invites, // never hide QR without mounting GuestEntryPass (most templates use this path).
    if (hasEntryPass || showAdmissionPass || showInviteQr || showSeatPass) {
      list.push({
        id: "pass",
        durationMs: slideMs + (hasEntryPass ? 4000 : 2000),
        content: (
          <div className="max-w-sm mx-auto px-6 text-center space-y-6">
            <p className="text-xs uppercase tracking-[0.35em]" style={{ color: accent }}>
              Your Pass
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <GuestHelpChip topicId="qr" tone="dark" />
              <GuestHelpChip topicId="seating" tone="dark" />
            </div>
            {hasEntryPass && props.entryPass && (
              <GuestEntryPass
                token={props.entryPass.token}
                code={props.entryPass.code}
                displayName={props.entryPass.displayName}
                eventName={props.event.title}
                eventDate={props.event.startDate}
                venueName={props.event.venueName}
                status={props.entryPass.status}
                instructions={props.entryPass.instructions}
                allowDownload={props.entryPass.allowDownload}
                allowPrint={props.entryPass.allowPrint}
                layout={props.design.layout}
                className="text-left shadow-2xl"
              />
            )}
            {showAdmissionPass && props.admissionQrDataUrl && (
              <>
                <BrandedQrImage
                  src={props.admissionQrDataUrl}
                  token={props.admissionQrToken ?? undefined}
                  size={240}
                  mode="pass"
                  allowFullscreen
                  guestName={props.guestName ?? undefined}
                  caption={t("invite.show_at_gate")}
                  showDownload={false}
                />
                {props.admissionManualCode && (
                  <ManualGateCodeReveal code={props.admissionManualCode} variant="dark" />
                )}
              </>
            )}
            {showSeatPass && props.seatQrDataUrl && props.seatLookupUrl && (
              <>
                <BrandedQrImage src={props.seatQrDataUrl} size={140} showDownload={false} caption={t("invite.your_seat")} />
                <Button variant="outline" size="sm" asChild className="border-white/30 text-white hover:bg-white/10">
                  <a href={props.seatLookupUrl} target="_blank" rel="noopener noreferrer">{t("invite.find_seat")}</a>
                </Button>
              </>
            )}
            {showInviteQr && props.qrDataUrl && (
              <>
                <BrandedQrImage src={props.qrDataUrl} token={props.guestQrToken ?? undefined} size={160} showDownload={false} />
                {props.admissionManualCode && (
                  <ManualGateCodeReveal code={props.admissionManualCode} variant="dark" />
                )}
              </>
            )}
          </div>
        ),
      });
    }

    list.push({
      id: "thanks",
      durationMs: slideMs,
      content: (
        <div className="max-w-md mx-auto px-8 text-center space-y-6">
          <p className="text-xs uppercase tracking-[0.35em]" style={{ color: secondary }}>
            {t("invite.with_love")}
          </p>
          <p
            className="font-display text-xl sm:text-2xl leading-relaxed opacity-95 whitespace-pre-line"
            style={{
              fontFamily: resolveThankYouFontStack(
                props.experienceConfig?.thankYouFontFamily
              ),
            }}
          >
            {props.experienceConfig?.thankYouMessage ??
              t("invite.thank_you_celebration")}
          </p>
          <div className="flex flex-wrap gap-3 justify-center pt-4">
            <CalendarActionsMenu
              variant="dark"
              accentColor={accent}
              secondaryColor={secondary}
              event={{
                title: displayEvent.title,
                startDateRaw: props.event.startDateRaw ?? props.event.startDate,
                venue: displayEvent.venueName ?? undefined,
                description: displayEvent.description ?? undefined,
              }}
            />
            <Button variant="outline" size="sm" onClick={handleShare} className="border-white/30 text-white hover:bg-white/10">
              {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
              {copied ? t("invite.copied") : t("invite.share")}
            </Button>
          </div>
        </div>
      ),
    });

    return list;
  }, [
    props,
    displayEvent,
    name1,
    name2,
    dateParts,
    colors,
    fonts,
    accent,
    secondary,
    textColor,
    galleryItems,
    showRsvp,
    countdownStyle,
    copied,
    locale,
    t,
    handleShare,
    hubTabs,
    hiddenLayers,
  ]);

  const total = scenes.length;
  const current = scenes[index] ?? scenes[0];
  const progress = total > 0 ? (index + 1) / total : 0;

  const next = useCallback(() => setIndex((i) => (i + 1) % total), [total]);
  const prev = useCallback(() => setIndex((i) => (i - 1 + total) % total), [total]);

  useEffect(() => {
    function onSection(event: Event) {
      const sectionId = (event as CustomEvent<{ sectionId?: string }>).detail?.sectionId;
      if (!sectionId) return;
      const found = scenes.findIndex((scene) => scene.id === sectionId);
      if (found < 0) return;
      event.preventDefault();
      setPaused(true);
      setIndex(found);
    }
    window.addEventListener(INVITE_SECTION_EVENT, onSection);
    return () => window.removeEventListener(INVITE_SECTION_EVENT, onSection);
  }, [scenes]);

  useEffect(() => {
    if (staticPreview || paused || total <= 1) return;
    const id = setTimeout(next, current?.durationMs ?? slideMs);
    return () => clearTimeout(id);
  }, [index, paused, staticPreview, total, next, current?.durationMs]);

  const bgMedia = props.backgroundVideoUrl || props.backgroundImageUrl || props.event.coverImageUrl;

  return (
    <InviteViewportShell
      mode={staticPreview ? "thumbnail" : props.embedded ? "embedded" : "live"}
      scrollable={false}
      className="overflow-hidden cinematic-spotlight-root inv-text-on-dark h-full"
      style={{
        background: typeof bg === "string" && (bg.startsWith("rgba") || bg.startsWith("linear")) ? bg : bg,
        fontFamily: "var(--font-sans)",
        ...(props.design?.studio?.headingSize
          ? { ["--inv-heading-size" as string]: `${props.design.studio.headingSize}px` }
          : {}),
        ...(props.design?.studio?.bodySize
          ? { ["--inv-body-size" as string]: `${props.design.studio.bodySize}px` }
          : {}),
        ...(props.design?.studio?.scriptSize
          ? { ["--inv-script-size" as string]: `${props.design.studio.scriptSize}px` }
          : {}),
        ...(props.design?.fonts?.heading
          ? { ["--font-display" as string]: resolveThankYouFontStack(props.design.fonts.heading) }
          : {}),
        ...(props.design?.fonts?.body
          ? { ["--font-sans" as string]: resolveThankYouFontStack(props.design.fonts.body) }
          : {}),
      }}
    >
      {!staticPreview && !hiddenLayers.has("environment") && (
        <div className="pointer-events-none absolute inset-0" style={{ zIndex: layerZ.environment }}>
          <ParticleEnvironment presetId={environmentId} intensity="medium" />
        </div>
      )}
      <OutroExperienceOverlay
        outroId={outroId}
        message={props.experienceConfig?.thankYouMessage}
        accentColor={secondary}
      />

      <div className="absolute inset-0" style={{ zIndex: layerZ.background }}>
        {props.backgroundVideoUrl ? (
          <UploadedMedia
            src={props.backgroundVideoUrl}
            video
            className="h-full w-full object-cover cinematic-ken-burns"
          />
        ) : bgMedia ? (
          <UploadedMedia src={bgMedia} alt="" className="h-full w-full object-cover cinematic-ken-burns" />
        ) : (
          <ExperienceBackgroundLayer
            packId={props.experienceConfig?.backgroundPackId}
            fallbackColor={bg}
            overlayClassName="bg-gradient-to-b from-black/20 via-transparent to-black/40"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/35 to-black/75" />
        <div className="absolute inset-0 cinematic-vignette pointer-events-none" />
      </div>

      <div
        className={cn(
          "cinematic-spotlight-stage relative z-10 flex flex-col min-h-0 h-full safe-area-pb",
          staticPreview ? "flex-1" : props.embedded ? "min-h-[min(100dvh,640px)]" : "flex-1"
        )}
      >
        <div
          data-inv-scroller=""
          className={cn(
            "flex-1 flex justify-center relative min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-4 py-4",
            current?.id === "rsvp" ? "items-start" : "items-center"
          )}
          style={{ touchAction: "pan-y" }}
        >
          {!staticPreview && current?.id !== "rsvp" ? (
            <>
              <button type="button" aria-label={t("invite.previous")} className="absolute left-0 top-0 bottom-0 w-12 z-20" style={{ touchAction: "pan-y" }} onClick={prev} />
              <button type="button" aria-label={t("invite.next")} className="absolute right-0 top-0 bottom-0 w-12 z-20" style={{ touchAction: "pan-y" }} onClick={next} />
            </>
          ) : null}

          <AnimatePresence mode="wait">
            <motion.div
              key={current?.id}
              initial={transitionMotion.initial}
              animate={transitionMotion.animate}
              exit={transitionMotion.exit}
              transition={transitionMotion.transition as Transition}
              id={current?.id}
              className="relative z-30 w-full"
              style={{ color: textColor }}
            >
              {current?.content}
            </motion.div>
          </AnimatePresence>

          {!staticPreview ? (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="absolute safe-area-inset-bottom right-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-md touch-manipulation"
              aria-label={paused ? t("invite.play") : t("invite.pause")}
            >
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
          ) : null}
        </div>

        <div className="px-4 pb-5 pt-1 space-y-3">
          {props.portalActions &&
            props.portalActions.length > 0 &&
            props.onPortalAction &&
            !hiddenLayers.has("actions") && (
            <div
              className="rounded-2xl border border-white/15 bg-black/25 backdrop-blur-md px-3 py-2.5"
              style={{ position: "relative", zIndex: layerZ.actions }}
            >
              <GuestPortalQuickActions
                actions={props.portalActions.slice(0, 6)}
                variant="dark-chips"
                compact
                loadingKey={props.portalActionLoadingKey}
                shareCopied={props.shareCopied}
                onRun={props.onPortalAction}
                error={props.portalActionError}
              />
            </div>
          )}
          <div className="h-0.5 w-full rounded-full bg-white/10 overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ background: `linear-gradient(90deg, ${accent}, ${secondary})` }}
              animate={{ width: `${progress * 100}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>
          <div className="flex items-center justify-center gap-1.5">
            {scenes.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-label={t("invite.scene_n", { n: i + 1 })}
                onClick={() => setIndex(i)}
                className={cn(
                  "h-1 rounded-full transition-all duration-300 touch-manipulation",
                  i === index ? "w-6 bg-white" : "w-1.5 bg-white/30 hover:bg-white/50"
                )}
              />
            ))}
          </div>
          {staticPreview ? null : (
            <div className="flex items-center justify-center gap-4 text-white/70">
              <button type="button" onClick={prev} className="p-2 touch-manipulation hover:text-white" aria-label={t("invite.previous_scene")}>
                <ChevronLeft className="h-5 w-5" />
              </button>
              {showRsvp ? (
                <button
                  type="button"
                  data-testid="invitation-guest-reply"
                  className="min-h-11 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black touch-manipulation"
                  onClick={() => {
                    const found = scenes.findIndex((scene) => scene.id === "rsvp");
                    if (found < 0) return;
                    setPaused(true);
                    setIndex(found);
                    requestAnimationFrame(() => {
                      document.querySelector<HTMLElement>("[data-inv-scroller]")?.scrollTo({ top: 0 });
                      const choice = document.querySelector<HTMLElement>("[data-testid='rsvp-choice-ACCEPTED']");
                      choice?.scrollIntoView({ block: "center", behavior: "auto" });
                    });
                  }}
                >
                  {t("invite.reply")}
                </button>
              ) : null}
              <button type="button" onClick={next} className="p-2 touch-manipulation hover:text-white" aria-label={t("invite.next_scene")}>
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>
      </div>
      {staticPreview ? null : <InviteGuestHelpFab />}
    </InviteViewportShell>
  );
}
