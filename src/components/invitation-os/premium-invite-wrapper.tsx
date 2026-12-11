"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GuestInvitationPortal } from "@/components/guest-portal/guest-invitation-portal";
import type { PremiumInviteExperienceProps } from "@/components/invitation-mvp/premium-invite-experience";
import { catalogueOpeningOwnsFirstTap } from "@/lib/experience/catalogue-opening-identity";
import { TapToBeginExperience } from "@/components/invitations/tap-to-begin-experience";
import { hourglassEngraving } from "@/lib/invitation/hourglass-identity";
import { InvitationAudioControls } from "@/components/invitations/invitation-audio-controls";
import { isDarkColor } from "@/lib/invitation-theme/color-utils";
import { CeleventicSoftIntro } from "@/components/experience-engine/celeventic-soft-intro";
import { AdmissionCompanionHandoff } from "@/components/admission/admission-companion-handoff";
import { PartyAdmissionSwitch } from "@/components/admission/party-admission-switch";
import { InteractiveReveal } from "@/components/experience-engine/interactive-reveal";
import { SceneErrorBoundary } from "@/components/experience-engine/scene-error-boundary";
import { CeremonyErrorBoundary } from "@/components/invitation-os/ceremony-error-boundary";
import { ClientErrorBoundary } from "@/components/ui/client-error-boundary";
import { resetInviteScrollToCover } from "@/components/invitation-paged/use-active-page";
import { isPreviewInvitationId } from "@/lib/invitation/guest-portal-actions";
import type { MusicSelection } from "@/lib/music/music-types";
import type { OpeningExperienceId } from "@/lib/experience/experience-types";
import { isAureliaFamilyOpening } from "@/lib/experience/aurelia-editorial";
import type { RevealMode } from "@/lib/invitation-studio/studio-types";
import { DEFAULT_HUB_TABS } from "@/lib/experience/experience-types";
import { enrichDesignWithExperienceDNA } from "@/lib/experience/experience-engine-v2";
import {
  claimReturningInvitationAudio,
  consumeInvitationAudioHandoff,
  createInvitationAudioManager,
  type InvitationAudioManager,
  holdInvitationAudio,
  markInvitationAudioHandoff,
  pauseAllInvitationAudio,
  peekHeldInvitationAudio,
} from "@/lib/music/invitation-audio-manager";
import {
  phaseAfterSoftIntro,
  introGestureAudioAction,
  resolveInitialInvitePhase,
  resolveSoftIntroAtmosphere,
  type InvitePipelinePhase,
} from "@/lib/experience-engine/soft-intro";
import { forgetSoftIntroThisSession } from "@/lib/experience-engine/soft-intro-playback";
import { getLayoutMediaPack } from "@/lib/invitation/layout-media-identity";
import { introAtmosphereUrlFromDesign } from "@/lib/invitation/studio-media-utils";
import { resolveThankYouFontStack } from "@/lib/invitation-theme/fonts";
import {
  TRADITIONAL_MARRIAGE_ENVELOPE_ART_URL,
  resolveSealInitials,
  type VisionBoardContent,
} from "@/lib/invitation/vision-board";
import { resolveSealStyle } from "@/lib/invitation/seal-design";
import { resolveFuneralEnvelopeSeal } from "@/lib/invitation/funeral-envelope-seal";
import { resolveMemorialHonoureePortraitUrl } from "@/lib/experience/memorial-portrait";
import {
  mergeWeddingBoard,
  resolveAfarisCoupleNames,
  resolveIntroCoupleLine,
  type WeddingBoardContent,
} from "@/lib/invitation/wedding-board";
import { onInvitationReplay } from "@/lib/experience/replay-invitation";
import {
  forgetOpeningSeen,
  openingMemoryKey,
  rememberOpeningSeen,
} from "@/lib/experience/opening-visit-memory";
import { forceUnlockInvitationViewport, armLiveInvitationScroller, assertPortalViewportInteractive } from "@/lib/experience-engine/reveal-runtime";
import { OpeningContinue } from "@/components/experience/opening-continue";
import {
  assertMandatoryMemorialEnvelopeInvariant,
  isLiveGuestInviteMount,
  logLiveRevealDiagnostic,
  resolveEnvelopeAutoOpen,
  resolveLiveRevealConfiguration,
  resolvePhaseAfterTapBegin,
} from "@/lib/experience/live-envelope-contract";

const PHASE_DIAG_ENABLED =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_CELEVENTIC_LIVE_REVEAL_DIAG === "1";

function logInvitePhase(payload: Record<string, unknown>): void {
  if (!PHASE_DIAG_ENABLED) return;
  console.info("[invite-phase]", payload);
}

/**
 * Full opening pipeline (platform → ceremony → invite):
 * Celeventic brand MP4 → Tap to Begin → Opening reveal (envelope/curtain) → Guest portal
 *
 * Curtain ceremonies own the tap after the brand video:
 * brand MP4 → closed curtain (await touch) → slow open → Guest portal
 *
 * Template DNA / picture intros are retired, the brand video is the only intro.
 */
type ExperiencePhase = InvitePipelinePhase;

interface PremiumInviteWrapperProps extends PremiumInviteExperienceProps {
  revealEnabled?: boolean;
  revealMode?: RevealMode;
  openingExperience?: OpeningExperienceId;
  /** Catalog SKU slug. Enables live memorial-envelope normalization. */
  catalogSlug?: string | null;
  musicEnabled?: boolean;
  /** When false, music only loads after tap-to-begin (catalog thumbnails). */
  musicAutoplay?: boolean;
  musicUrl?: string | null;
  musicSelection?: MusicSelection | null;
  backgroundImageUrl?: string | null;
  backgroundVideoUrl?: string | null;
  rsvpRequired?: boolean;
  admissionQrDataUrl?: string | null;
  admissionQrToken?: string | null;
  admissionManualCode?: string | null;
  guestQrToken?: string | null;
  seatLookupUrl?: string | null;
  companionUrl?: string | null;
  /**
   * Internal handoff target for post-gate jump. Always the companion URL when
   * post-admission is enabled, never shown as a guest CTA until unlocked.
   */
  companionHandoffHref?: string | null;
  /** Poll admission and jump to companion only when fully admitted. */
  watchAdmissionHandoff?: boolean;
  /**
   * Partial-admission progress + Event Access switch (party-scoped).
   * Shown on the invitation while admittedCount > 0 and remaining > 0.
   */
  partyAdmission?: {
    admittedCount: number;
    allowance: number;
    state?: string | null;
    companionHref: string;
  } | null;
  seatQrDataUrl?: string | null;
  fullScreen?: boolean;
  embedded?: boolean;
  /** Gallery swipe/arrows even when embedded in a compact preview frame */
  galleryInteractive?: boolean;
  /** Skip reveal ceremony (e.g. thumbnail auto-scroll previews) */
  skipReveal?: boolean;
  /** Skip tap-to-begin gate (non-interactive thumbnails) */
  skipTapGate?: boolean;
  /** Skip template DNA / variant intro (studio/catalog previews) */
  skipIntro?: boolean;
  /**
   * Skip platform Celeventic soft intro.
   * When omitted, follows `skipIntro` so thumbnails stay snappy while live + full
   * preview still get consistent branding.
   */
  skipSoftIntro?: boolean;
  /** Skip INVITE_OPEN analytics (catalog/studio previews) */
  skipAnalytics?: boolean;
  /**
   * Catalogue “Tap to open envelope” already consumed the gesture,
   * start the opening reveal immediately (music unlocks via onBegin).
   */
  autoOpenReveal?: boolean;
  contactEmail?: string | null;
  seatingEnabled?: boolean;
  menuUrl?: string | null;
  menuBody?: string | null;
  registryUrl?: string | null;
  seatTable?: string | null;
  seatLabel?: string | null;
}

export function PremiumInviteWrapper({
  revealEnabled = true,
  revealMode,
  openingExperience: openingExperienceProp,
  catalogSlug: catalogSlugProp,
  musicEnabled,
  musicUrl,
  musicSelection,
  musicAutoplay,
  fullScreen = true,
  embedded,
  galleryInteractive,
  skipReveal = false,
  skipTapGate = false,
  skipIntro = false,
  skipSoftIntro,
  skipAnalytics = false,
  autoOpenReveal = false,
  watchAdmissionHandoff = false,
  ...props
}: PremiumInviteWrapperProps) {
  const enrichedDesign = useMemo(
    () => enrichDesignWithExperienceDNA(props.design),
    [props.design]
  );
  const experience = enrichedDesign.experience;
  const enabledTabs = experience?.enabledTabs ?? DEFAULT_HUB_TABS;
  const themeColors = enrichedDesign.colors;

  const liveReveal = useMemo(
    () =>
      resolveLiveRevealConfiguration({
        catalogSlug: catalogSlugProp,
        layout: enrichedDesign.layout,
        eventTitle: props.event.title,
        studio: enrichedDesign.studio,
        experience: enrichedDesign.experience,
        revealModeProp: revealMode,
        openingExperienceProp: openingExperienceProp,
        revealEnabledProp: revealEnabled,
        skipReveal,
      }),
    [
      catalogSlugProp,
      enrichedDesign.layout,
      enrichedDesign.studio,
      enrichedDesign.experience,
      props.event.title,
      revealMode,
      openingExperienceProp,
      revealEnabled,
      skipReveal,
    ]
  );

  const {
    resolvedOpeningExperience: openingExperience,
    isFuneralCollection,
    mandatoryMemorialEnvelope,
    showReveal,
    curtainOwnsTap,
  } = liveReveal;

  /**
   * LIVE guest mounts must never auto-open the sealed envelope, even if a
   * stale prop or preview helper passes autoOpenReveal=true. Catalogue /
   * studio / embedded demos may still opt in.
   */
  const isLiveGuest = isLiveGuestInviteMount({
    embedded,
    skipAnalytics,
    invitationId: props.invitation.id,
    uniqueLink: props.invitation.uniqueLink,
  });
  const envelopeAutoOpen = resolveEnvelopeAutoOpen({
    isLiveGuest,
    autoOpenReveal,
  });

  const wantsAutoplay = musicAutoplay ?? musicSelection?.autoPlay ?? true;
  // Curtain ceremonies own "touch to begin" after the brand video intro:
  // soft-intro (celeventic.mp4) → closed curtain (await tap) → slow open → portal.
  // DNA intro variants are retired, the brand video is the only intro.
  const needsTapGate = Boolean(
    !skipTapGate && !curtainOwnsTap && !catalogueOpeningOwnsFirstTap(catalogSlugProp)
  );

  useEffect(() => {
    logLiveRevealDiagnostic(liveReveal, { needsTapGate, envelopeAutoOpen });
    assertMandatoryMemorialEnvelopeInvariant({
      mandatoryMemorialEnvelope,
      isLiveGuest,
      config: liveReveal,
      envelopeAutoOpen,
      needsTapGate,
    });
  }, [liveReveal, needsTapGate, envelopeAutoOpen, mandatoryMemorialEnvelope, isLiveGuest]);

  const hasMusic =
    (musicEnabled || musicSelection?.url || musicUrl) &&
    (musicSelection?.url || musicUrl?.startsWith("http") || musicUrl?.startsWith("/"));

  const audioContinuesRef = useRef(peekHeldInvitationAudio()?.isPlaying() ?? false);
  const heldAudioRef = useRef<InvitationAudioManager | null | undefined>(undefined);
  const audioManager = useMemo(() => {
    if (!hasMusic) return null;
    if (heldAudioRef.current === undefined) {
      heldAudioRef.current = claimReturningInvitationAudio();
    }
    return heldAudioRef.current ?? createInvitationAudioManager(musicSelection, musicUrl);
  }, [hasMusic, musicSelection, musicUrl]);

  const introEnabled = false;

  const pipelineFlags = useMemo(
    () => ({
      skipSoftIntro,
      skipIntro,
      introEnabled,
      needsTapGate,
      showReveal,
    }),
    [skipSoftIntro, skipIntro, introEnabled, needsTapGate, showReveal]
  );

  const layoutMedia = getLayoutMediaPack(enrichedDesign.layout);
  // TM soft intro must match embroidery pre-reveal, never the printed card art.
  const layoutFallbackUrl =
    enrichedDesign.layout === "traditional-marriage-ceremony"
      ? TRADITIONAL_MARRIAGE_ENVELOPE_ART_URL
      : (layoutMedia?.background ?? layoutMedia?.hero ?? null);
  const mediaHero =
    enrichedDesign.media?.find((m) => m.role === "hero" || m.role === "background")?.url ?? null;
  const memorialPortraitSrc = isFuneralCollection
    ? resolveMemorialHonoureePortraitUrl({
        coverImageUrl: props.event.coverImageUrl,
        media: enrichedDesign.media,
      })
    : null;
  // Studio's dedicated "pre-invite welcome photo" upload, soft-intro / BEGIN gate only,
  // never the hero, gallery, or page background behind the rest of the invite.
  const introImageUrl = introAtmosphereUrlFromDesign(enrichedDesign);
  const softAtmosphereUrl = resolveSoftIntroAtmosphere({
    introImageUrl,
    backgroundImageUrl: props.backgroundImageUrl,
    coverImageUrl: props.event.coverImageUrl,
    mediaUrl: mediaHero,
    layoutFallbackUrl,
  });

  const visionBoard = (enrichedDesign.studio as { visionBoard?: VisionBoardContent } | undefined)
    ?.visionBoard;
  const isBlushGateLayout = enrichedDesign.layout === "forever-afaris-wedding";
  const weddingBoard = useMemo(
    () =>
      isBlushGateLayout
        ? mergeWeddingBoard(
            (enrichedDesign.studio as { weddingBoard?: WeddingBoardContent } | undefined)
              ?.weddingBoard
          )
        : null,
    [enrichedDesign.studio, isBlushGateLayout]
  );
  // Tap-to-begin: full couple names only (never shortened first-names + leftovers).
  // Ceremony titles/phrases live once on the invitation body, not on this gate.
  const storedTapCoupleName1 = (
    weddingBoard?.coupleName1?.trim() ||
    visionBoard?.coupleName1?.trim() ||
    ""
  );
  const storedTapCoupleName2 = (
    weddingBoard?.coupleName2?.trim() ||
    visionBoard?.coupleName2?.trim() ||
    ""
  );
  // Repair the known legacy Afaris snapshot at read time. Older published
  // designs stored the groom without his first name; keeping that stale value
  // would reintroduce a shortened second couple line on the live gate.
  const isAfarisLayout =
    enrichedDesign.layout === "forever-afaris-wedding" ||
    enrichedDesign.layout === "traditional-marriage-ceremony";
  const tapCoupleNames = isAfarisLayout
    ? resolveAfarisCoupleNames(storedTapCoupleName1, storedTapCoupleName2)
    : { coupleName1: storedTapCoupleName1, coupleName2: storedTapCoupleName2 };
  const tapCoupleName1 = tapCoupleNames.coupleName1;
  const tapCoupleName2 = tapCoupleNames.coupleName2;
  const hasTapCoupleNames = Boolean(tapCoupleName1 && tapCoupleName2);
  const tapFuneralHonouree =
    isFuneralCollection
      ? props.event.deceasedName?.trim() ||
        tapCoupleName1 ||
        props.invitation.name?.trim() ||
        null
      : null;
  const tapCeremonyLabel = hasTapCoupleNames
    ? null
    : isFuneralCollection
      ? visionBoard?.eyebrow?.trim() ||
        enrichedDesign.introText?.trim() ||
        "IN LOVING MEMORY"
      : enrichedDesign.introText?.trim() || props.event.title?.trim() || undefined;

  const softAccent =
    themeColors?.accent ??
    (enrichedDesign.layout === "traditional-marriage-ceremony" ? "#A18373" : undefined);
  const softSecondary =
    themeColors?.primary ??
    (enrichedDesign.layout === "traditional-marriage-ceremony" ? "#F5EBE3" : undefined);

  const [phase, setPhaseState] = useState<ExperiencePhase>(() =>
    audioContinuesRef.current ? "portal" : resolveInitialInvitePhase(pipelineFlags)
  );
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const setPhase = useCallback(
    (next: ExperiencePhase, reason: string) => {
      setPhaseState((prev) => {
        logInvitePhase({
          from: prev,
          to: next,
          reason,
          timestamp: Date.now(),
          showReveal,
          revealMode: liveReveal.resolvedRevealMode,
          openingExperience: liveReveal.resolvedOpeningExperience,
          isLiveGuest,
          envelopeAutoOpen,
        });
        return next;
      });
    },
    [
      showReveal,
      liveReveal.resolvedRevealMode,
      liveReveal.resolvedOpeningExperience,
      isLiveGuest,
      envelopeAutoOpen,
    ]
  );
  /** Bumps on Replay Opening so soft-intro / tap / reveal remount from frame 0. */
  const [ceremonyGeneration, setCeremonyGeneration] = useState(0);
  const tracked = useRef(false);
  const audioStarted = useRef(false);

  const isPreviewInvite =
    isPreviewInvitationId(props.invitation.id) || props.invitation.uniqueLink === "preview";
  // Hosts reviewing a preview or thumbnail must always get the full ceremony.
  const remembersVisits = !skipAnalytics && !embedded && !isPreviewInvite;
  const ceremonyMemoryKey = useMemo(
    () => openingMemoryKey(props.invitation.id, props.guestId, props.openingEpoch),
    [props.invitation.id, props.guestId, props.openingEpoch]
  );

  // Every fresh document load plays brand → tap → envelope/gate. Visit memory
  // only records completion for analytics. It never auto-skips the ceremony.
  useEffect(() => {
    if (embedded || skipSoftIntro === true) return;
    forgetSoftIntroThisSession(props.invitation.uniqueLink || props.invitation.id);
    forgetOpeningSeen(ceremonyMemoryKey);
  }, [
    ceremonyMemoryKey,
    embedded,
    props.invitation.id,
    props.invitation.uniqueLink,
    skipSoftIntro,
  ]);

  useEffect(() => {
    if (!remembersVisits || phase !== "portal") return;
    rememberOpeningSeen(ceremonyMemoryKey);
  }, [ceremonyMemoryKey, phase, remembersVisits]);

  useEffect(() => {
    if (tracked.current || skipAnalytics) return;
    if (isPreviewInvitationId(props.invitation.id) || props.invitation.uniqueLink === "preview") {
      return;
    }
    tracked.current = true;
    fetch("/api/invitation-os/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventType: "INVITE_OPEN",
        invitationId: props.invitation.id,
        guestId: props.guestId,
      }),
    }).catch(() => {});
  }, [props.invitation.id, props.invitation.uniqueLink, props.guestId, skipAnalytics]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      const href = anchor?.getAttribute("href") ?? "";
      if (/\/memories|\/memory-upload|\/memory\//.test(href)) {
        markInvitationAudioHandoff();
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    return () => {
      if (consumeInvitationAudioHandoff()) {
        holdInvitationAudio(audioManager);
        return;
      }
      audioManager?.destroy();
    };
  }, [audioManager]);

  useEffect(() => {
    if (audioManager && hasMusic) {
      if (audioManager.isPlaying()) {
        audioStarted.current = true;
        return;
      }
      audioManager.prime();
    }
  }, [audioManager, hasMusic]);

  const startAudio = useCallback(async () => {
    if (!audioManager || audioStarted.current) return;
    if (audioManager.isPlaying()) {
      audioStarted.current = true;
      return;
    }
    if (!wantsAutoplay) return;
    // Call play() immediately from the gesture stack. Do not delay with
    // unrelated awaits before the first media.play().
    const ok = await audioManager.play();
    if (ok) audioStarted.current = true;
  }, [audioManager, wantsAutoplay]);

  /**
   * The Celeventic intro film owns the audio stage. Its own soundtrack is the
   * only thing a guest may hear between "Open Invitation" and the end of the
   * clip, so the tap that starts the video must not start template music.
   *
   * Every live pipeline has a second gesture after the film. "Tap to Begin",
   * or the envelope/curtain tap when that beat owns the opening, and that
   * gesture is what starts the invitation's own track. Only when no such
   * gesture exists (thumbnail / auto-open previews that jump straight to the
   * portal) do we spend this tap on a silent authorisation, so the later
   * programmatic `play()` is not blocked by autoplay policy.
   */
  const introAudioAction = introGestureAudioAction({
    needsTapGate,
    showReveal,
    wantsAutoplay,
  });

  const unlockInviteAudio = useCallback(() => {
    if (!audioManager) return;
    if (introAudioAction === "prime") {
      audioManager.prime();
      return;
    }
    // Fire-and-forget inside the click handler so Safari keeps user activation.
    void audioManager.armSilently();
  }, [audioManager, introAudioAction]);

  /**
   * The film has started. Nothing else may be audible underneath it, not a
   * previously primed track, not a manager left running by another invitation
   * preview in the same document.
   */
  const silenceForIntroVideo = useCallback(() => {
    pauseAllInvitationAudio();
    audioManager?.pause();
    audioStarted.current = false;
  }, [audioManager]);

  // Each beat receives these as its completion callback, and a beat may hang
  // its own timers off that identity. Keeping them stable means a re-render
  // from anywhere above (i18n bootstrap, session refresh, consent banner)
  // cannot disturb a ceremony that is already mid-flight.
  const [portalEntrance, setPortalEntrance] = useState<"none" | "from-top" | "fade">("none");

  const afterSoftIntro = useCallback(() => {
    // Tap to Begin and the envelope/curtain reveal are never silently
    // skipped, not on first visit, not on a return visit. A returning
    // guest can use the visible "Skip intro" control on that beat; the
    // ceremony itself always continues normally from here.
    const next = phaseAfterSoftIntro(pipelineFlags);
    // Aurelia-style pipelines skip tap + envelope, so the film hands
    // straight to the invitation. Start the template score now. The
    // Open Invitation gesture already armed the element silently.
    if (next === "portal") {
      void startAudio();
    }
    setPhase(next, "soft-intro-complete");
  }, [pipelineFlags, setPhase, startAudio]);

  const afterReveal = useCallback(() => {
    // Unlock BEFORE portal paints, never hand the guest a locked viewport.
    forceUnlockInvitationViewport("reveal-complete");
    void startAudio();
    setPortalEntrance("none");
    setPhase("portal", "reveal-complete");
    resetInviteScrollToCover({ smooth: false });
    requestAnimationFrame(() => {
      forceUnlockInvitationViewport("portal-raf");
      armLiveInvitationScroller();
      assertPortalViewportInteractive();
      // Do not snap scroll again. A second reset ate the guest's first swipe.
    });
  }, [startAudio, setPhase]);

  const handleRevealCeremonyError = useCallback(
    (error: Error, beat: "soft-intro" | "tap-to-begin" | "reveal") => {
      if (beat !== "reveal") return;
      console.error("[invite-ceremony:reveal:diagnostic]", {
        beat,
        mandatoryMemorialEnvelope,
        openingExperience,
        layout: enrichedDesign.layout,
        catalogSlug: catalogSlugProp ?? null,
        message: error.message,
        name: error.name,
      });
      // Mandatory memorial: keep viewport unlocked for recovery UI; never portal.
      forceUnlockInvitationViewport("reveal-error");
    },
    [
      mandatoryMemorialEnvelope,
      openingExperience,
      enrichedDesign.layout,
      catalogSlugProp,
    ]
  );

  const remountRevealCeremony = useCallback(() => {
    forceUnlockInvitationViewport("reveal-retry");
    setCeremonyGeneration((n) => n + 1);
    setPhase("reveal", "reveal-retry");
  }, [setPhase]);

  const handleTapBegin = useCallback(() => {
    void startAudio();
    const next = resolvePhaseAfterTapBegin(showReveal, openingExperience);
    if (next === "reveal") {
      // Keep underlay pinned to cover while the envelope opens over it.
      resetInviteScrollToCover({ smooth: false });
      setPhase("reveal", "guest-tap-begin");
      return;
    }
    forceUnlockInvitationViewport("tap-begin-portal");
    armLiveInvitationScroller();
    setPortalEntrance("none");
    setPhase("portal", "tap-begin-portal");
    resetInviteScrollToCover({ smooth: false });
  }, [showReveal, openingExperience, startAudio, setPhase]);

  useEffect(() => {
    if (phase === "portal" && hasMusic && wantsAutoplay && !audioStarted.current) {
      void startAudio();
    }
  }, [phase, hasMusic, wantsAutoplay, startAudio]);

  // Guarantee mobile page scroll after ceremony, never leave reveal lock stuck.
  useEffect(() => {
    if (phase !== "portal" || typeof document === "undefined") return;
    forceUnlockInvitationViewport("portal-effect");
    document.documentElement.classList.remove("reveal-scroll-locked");
    document.body.style.overflow = "";
    document.body.style.touchAction = "";
    document.body.style.pointerEvents = "";

    armLiveInvitationScroller();
    assertPortalViewportInteractive();
    return undefined;
  }, [phase]);

  // While the envelope is on top, freeze the underlay on the cover so peek never
  // shows / snaps a lower page.
  useEffect(() => {
    if (phase !== "reveal" || typeof document === "undefined") return;
    resetInviteScrollToCover({ smooth: false });
    const scroller = document.querySelector<HTMLElement>(".inv-paged-scroll");
    if (!scroller) return;
    const freeze = () => {
      if (scroller.scrollTop !== 0) scroller.scrollTop = 0;
    };
    freeze();
    scroller.addEventListener("scroll", freeze, { passive: true });
    const id = window.setInterval(freeze, 200);
    return () => {
      scroller.removeEventListener("scroll", freeze);
      window.clearInterval(id);
    };
  }, [phase]);

  const restartOpeningCeremony = useCallback(() => {
    // Full pipeline again: brand video → tap gate / reveal → portal.
    forgetOpeningSeen(ceremonyMemoryKey);
    forgetSoftIntroThisSession(props.invitation.uniqueLink || props.invitation.id);
    audioStarted.current = false;
    pauseAllInvitationAudio();
    try {
      const audio = audioManager?.getAudio();
      if (audio) {
        audio.currentTime = musicSelection?.startSec ?? 0;
      }
    } catch {
      /* ignore */
    }
    try {
      window.scrollTo(0, 0);
    } catch {
      /* ignore */
    }
    setCeremonyGeneration((n) => n + 1);
    setPortalEntrance("none");
    setPhase(resolveInitialInvitePhase(pipelineFlags), "replay-opening");
  }, [audioManager, ceremonyMemoryKey, musicSelection?.startSec, pipelineFlags, props.invitation.id, props.invitation.uniqueLink, setPhase]);

  // "Replay Opening" inside a template restarts from the brand video intro.
  useEffect(() => onInvitationReplay(restartOpeningCeremony), [restartOpeningCeremony]);

  // A phone can restore this page from memory when the guest switches apps.
  // That is not a refresh. Once they are inside the invitation, stay there.
  // Only a frozen opening film should start again.
  useEffect(() => {
    if (embedded || skipSoftIntro === true) return;
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      if (phaseRef.current === "portal") return;
      restartOpeningCeremony();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [embedded, restartOpeningCeremony, skipSoftIntro]);

  const showAudioControls = Boolean(
    audioManager && hasMusic && (phase === "portal" || phase === "reveal" || phase === "tap-to-begin")
  );

  // Template-aware chrome for the audio controller: accent tint + light/dark
  // surface derived from the theme so it belongs to the design, not bolted on.
  const audioControlProps = {
    trackTitle: musicSelection?.title ?? undefined,
    accentColor: themeColors?.accent,
    variant: isDarkColor(themeColors?.background ?? themeColors?.primary ?? "#0F172A")
      ? ("dark" as const)
      : ("light" as const),
  };

  const portal = (
    <SceneErrorBoundary sceneId="guest-portal">
      <GuestInvitationPortal
        {...props}
        design={enrichedDesign}
        fullScreen={fullScreen || enrichedDesign.studio?.fullScreen}
        embedded={embedded}
        galleryInteractive={galleryInteractive}
        seatLookupUrl={props.seatLookupUrl}
        companionUrl={props.companionUrl}
        seatQrDataUrl={props.seatQrDataUrl}
        experienceConfig={experience}
        enabledHubTabs={enabledTabs}
        openingComplete
      />
    </SceneErrorBoundary>
  );

  const portalWithEntrance =
    portalEntrance === "from-top" ? (
      <div className="inv-portal-open-from-top">{portal}</div>
    ) : portalEntrance === "fade" ? (
      <div className="inv-portal-enter">{portal}</div>
    ) : (
      portal
    );

  // DNA intro variants are retired; recover safely if an old phase value appears.
  useEffect(() => {
    if (phase !== "intro") return;
    if (needsTapGate) {
      setPhase("tap-to-begin", "legacy-intro-recovery");
      return;
    }
    if (showReveal) {
      setPhase("reveal", "legacy-intro-recovery");
      return;
    }
    void startAudio();
    forceUnlockInvitationViewport("legacy-intro-recovery");
    setPhase("portal", "legacy-intro-recovery");
  }, [phase, needsTapGate, showReveal, startAudio, setPhase]);

  // Both banners are admission conveniences layered over the ceremony. They poll
  // the network, so they are the likeliest thing here to throw on a flaky
  // connection, and losing an invitation to a broken banner is never an
  // acceptable trade. They degrade to nothing.
  const admissionHandoff =
    watchAdmissionHandoff &&
    !embedded &&
    (props.companionHandoffHref || props.companionUrl) &&
    props.invitation.uniqueLink ? (
      <ClientErrorBoundary fallback={null}>
        <AdmissionCompanionHandoff
          link={props.invitation.uniqueLink}
          companionHref={props.companionHandoffHref || props.companionUrl!}
          enabled
          onlyWhenFullyAdmitted
        />
      </ClientErrorBoundary>
    ) : null;

  const partyAdmissionBanner =
    !embedded &&
    phase !== "portal" &&
    props.partyAdmission &&
    props.invitation.uniqueLink &&
    props.partyAdmission.admittedCount > 0 ? (
      <ClientErrorBoundary fallback={null}>
        <PartyAdmissionSwitch
          link={props.invitation.uniqueLink}
          companionHref={props.partyAdmission.companionHref}
          initialAdmittedCount={props.partyAdmission.admittedCount}
          initialAllowance={props.partyAdmission.allowance}
          initialState={props.partyAdmission.state}
          mode="invitation"
        />
      </ClientErrorBoundary>
    ) : null;

  // 1) Canonical Celeventic brand video intro → 2) tap gate / reveal…
  if (phase === "soft-intro") {
    return (
      <>
        {admissionHandoff}
        {partyAdmissionBanner}
        <CeremonyErrorBoundary beat="soft-intro" onFallthrough={afterSoftIntro}>
          <CeleventicSoftIntro
            key={`soft-intro-${ceremonyGeneration}`}
            onComplete={afterSoftIntro}
            onUserGesture={unlockInviteAudio}
            onPlaybackStart={silenceForIntroVideo}
            invitationId={props.invitation.uniqueLink || props.invitation.id}
            forcePlay
            accentColor={softAccent}
            secondaryColor={softSecondary}
            quickHold={false}
            embedded={Boolean(embedded)}
          />
        </CeremonyErrorBoundary>
      </>
    );
  }

  if (phase === "intro") {
    return admissionHandoff;
  }

  if (phase === "tap-to-begin") {
    return (
      <>
        {admissionHandoff}
        {partyAdmissionBanner}
        <CeremonyErrorBoundary beat="tap-to-begin" onFallthrough={handleTapBegin}>
          <TapToBeginExperience
            key={`tap-begin-${ceremonyGeneration}`}
            onBegin={handleTapBegin}
            eventTitle={props.event.title}
            hostName={props.event.hostName}
            accentColor={themeColors?.accent ?? softAccent}
            primaryColor={themeColors?.primary ?? themeColors?.secondary}
            backgroundColor={themeColors?.background}
            atmosphereUrl={
              enrichedDesign.layout === "luxury-fashion-flagship" ? null : softAtmosphereUrl
            }
            ceremonyLabel={tapCeremonyLabel}
            invitationName={props.invitation.name}
            name1={hasTapCoupleNames ? tapCoupleName1 : tapFuneralHonouree}
            name2={hasTapCoupleNames ? tapCoupleName2 : null}
            layoutSlug={enrichedDesign.layout}
            category={experience?.collectionId}
            fontFamily={
              experience?.welcomeFontFamily
                ? resolveThankYouFontStack(experience.welcomeFontFamily)
                : undefined
            }
            fontScale={experience?.welcomeFontScale}
            textColorOverride={experience?.welcomeTextColor}
            accentColorOverride={experience?.welcomeAccentColor}
            scrim={experience?.welcomeScrim}
            ctaLabelOverride={undefined}
            hideCtaChip={enrichedDesign.layout === "luxury-fashion-flagship"}
            hashtag={
              hourglassEngraving({ name1: tapCoupleName1, name2: tapCoupleName2 }).tag || null
            }
            fashionAtmosphere={enrichedDesign.layout === "luxury-fashion-flagship"}
            ariaLabelOverride={
              enrichedDesign.layout === "luxury-fashion-flagship"
                ? `Open the ${experience?.fashionHouse?.houseName || "house"} invitation`
                : undefined
            }
            brandMarkLetter={
              enrichedDesign.layout === "luxury-fashion-flagship" &&
              !experience?.fashionHouse?.logoUrl
                ? experience?.fashionHouse?.monogram
                : undefined
            }
            brandMarkUrl={
              enrichedDesign.layout === "luxury-fashion-flagship"
                ? experience?.fashionHouse?.logoUrl
                : undefined
            }
            eventBeatOverride={
              enrichedDesign.layout === "luxury-fashion-flagship"
                ? {
                    eyebrow: experience?.fashionHouse?.whisperEyebrow,
                    script: experience?.fashionHouse?.whisperScript,
                    plain: experience?.fashionHouse?.whisperLine,
                  }
                : undefined
            }
            kickerLines={
              enrichedDesign.layout === "luxury-fashion-flagship"
                ? [
                    experience?.fashionHouse?.teaserPlaceLine,
                    experience?.fashionHouse?.teaserDateLine,
                  ].filter((line): line is string => Boolean(line?.trim()))
                : undefined
            }
          />
        </CeremonyErrorBoundary>
      </>
    );
  }

  if (phase === "reveal" || phase === "portal") {
    const isFuneralExperience =
      experience?.collectionId === "funeral" ||
      enrichedDesign.layout === "memorial-candle-tribute" ||
      Boolean(visionBoard?.sealEmblem?.trim()) ||
      /funeral|memorial|homegoing|in loving memory|rites for|one week|tribute/i.test(
        `${props.event.title} ${props.event.description ?? ""} ${enrichedDesign.layout ?? ""}`
      );
    const sealInitials = resolveSealInitials(
      visionBoard?.sealInitials ?? weddingBoard?.sealMonogram,
      {
        layout: enrichedDesign.layout,
        coupleName1: visionBoard?.coupleName1 ?? weddingBoard?.coupleName1,
        coupleName2: visionBoard?.coupleName2 ?? weddingBoard?.coupleName2,
        hostName: props.event.hostName,
        eventCategory: isFuneralExperience ? "Funeral" : undefined,
        eventTitle: props.event.title,
        invitationName: props.event.title,
      }
    );
    const funeralSeal = isFuneralExperience
      ? resolveFuneralEnvelopeSeal(enrichedDesign.layout)
      : null;
    const sealEmblem = isFuneralExperience
      ? visionBoard?.sealEmblem?.trim() || funeralSeal?.emblem || "✝"
      : visionBoard?.sealEmblem?.trim() || undefined;
    const sealStyle = resolveSealStyle(
      isFuneralExperience
        ? {
            ...visionBoard,
            sealDesign:
              visionBoard?.sealDesign && visionBoard.sealDesign !== "classic-peach-pearl"
                ? visionBoard.sealDesign
                : funeralSeal?.design ?? "charcoal",
          }
        : visionBoard
    );
    const openingCopy = weddingBoard
      ? {
          monogram: weddingBoard.sealMonogram,
          instruction: weddingBoard.openingInstruction,
          gateWord: weddingBoard.gateWord,
          addressLine: weddingBoard.envelopeAddressLine,
          envelopeStyle: weddingBoard.envelopeStyle,
          gateStyle: weddingBoard.gateStyle,
          sealColor: weddingBoard.sealColor,
          sealMotif: weddingBoard.sealMotif,
          haptics: weddingBoard.haptics,
          palette: {
            accentColor: weddingBoard.accentColor,
            blushColor: weddingBoard.blushColor,
            inkColor: weddingBoard.inkColor,
            canvasColor: weddingBoard.canvasColor,
          },
          coupleLine: resolveIntroCoupleLine(
            weddingBoard.coupleName1,
            weddingBoard.coupleName2
          ),
        }
      : undefined;

    /**
     * Portal stays mounted across reveal → portal so EntranceReveal / media
     * never remount into a stuck opacity-0 blank page. The envelope overlays
     * on top and fades clear; underlay peek replaces nested children.
     *
     * Catalogue frames hide that underlay during the ceremony. It still needs
     * the frame's definite height: paged invitations use container-size
     * containment, and a height of auto collapses them to an empty box. The
     * names stay in the DOM and the phone looks blank after the opening.
     */
    const embeddedFrameStyle = embedded
      ? { height: "100%", minHeight: "100%", width: "100%" }
      : null;
    const portalLive = (
      <div
        className={
          [
            embedded ? "h-full w-full min-h-0" : "",
            phase === "portal" && portalEntrance === "from-top"
              ? "inv-portal-open-from-top"
              : phase === "portal" && portalEntrance === "fade"
                ? "inv-portal-enter"
                : phase === "reveal"
                  ? "pointer-events-none"
                  : "",
          ]
            .filter(Boolean)
            .join(" ") || undefined
        }
        style={
          phase === "reveal"
            ? {
                // Keep underlay mounted for peek, but never let it win the
                // stacking context over the sealed envelope (z-index race with
                // `.invite-viewport-live { z-index: 50 }`).
                position: "relative",
                zIndex: 1,
                pointerEvents: "none",
                ...embeddedFrameStyle,
                ...(embedded
                  ? { opacity: 0, visibility: "hidden" as const, overflow: "hidden" }
                  : null),
              }
            : (embeddedFrameStyle ?? undefined)
        }
        aria-hidden={phase === "reveal" ? true : undefined}
      >
        {portal}
      </div>
    );

    return (
      <>
        {admissionHandoff}
        {partyAdmissionBanner}
        {portalLive}
        {phase === "reveal" ? (
          <CeremonyErrorBoundary
            beat="reveal"
            fallthroughPolicy={mandatoryMemorialEnvelope ? "hold" : "advance"}
            onFallthrough={afterReveal}
            onError={handleRevealCeremonyError}
            recoverFallback={
              <div
                className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-[#0a0908] px-6 text-center"
                data-ceremony-recover="reveal"
                role="alert"
              >
                <p
                  className="max-w-sm text-sm tracking-wide text-[#F7EFD8]/90"
                  style={{ fontFamily: "var(--font-cinzel), Cinzel, serif" }}
                >
                  The opening ceremony could not start. Your invitation is still here.
                </p>
                <button
                  type="button"
                  onClick={remountRevealCeremony}
                  className="rounded-full border border-[#E0B84A]/70 bg-black/70 px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#F7EFD8]"
                  data-ceremony-retry="reveal"
                >
                  Show sealed envelope
                </button>
              </div>
            }
          >
            <InteractiveReveal
              key={`reveal-${ceremonyGeneration}`}
              openingExperience={openingExperience}
              guestName={props.guestName}
              eventTitle={props.event.title}
              hostName={props.event.hostName}
              musicEnabled={Boolean(hasMusic)}
              enableSounds={isFuneralExperience ? false : experience?.enableRevealSounds}
              sealInitials={sealInitials}
              sealEmblem={sealEmblem}
              sealStyle={sealStyle}
              openingCopy={openingCopy}
              fashionHouse={experience?.fashionHouse}
              aureliaWedding={experience?.aureliaWedding}
              embedded={Boolean(embedded)}
              autoOpen={envelopeAutoOpen}
              allowSkip={
                Boolean(embedded) &&
                (openingExperience === "luxury-fashion-flagship" ||
                  isAureliaFamilyOpening(openingExperience))
              }
              ceremonialDoves={isFuneralExperience}
              portraitSrc={memorialPortraitSrc}
              catalogSlug={catalogSlugProp}
              layoutSlug={enrichedDesign.layout}
              onBegin={() => {
                void startAudio();
              }}
              onComplete={afterReveal}
            />
          </CeremonyErrorBoundary>
        ) : null}
        {phase === "reveal" ? <OpeningContinue onComplete={afterReveal} /> : null}
        {showAudioControls && audioManager && (
          <InvitationAudioControls
            manager={audioManager}
            embedded={embedded}
            {...audioControlProps}
          />
        )}
      </>
    );
  }

  return (
    <>
      {admissionHandoff}
      {partyAdmissionBanner}
      {portalWithEntrance}
      {showAudioControls && audioManager && (
        <InvitationAudioControls manager={audioManager} embedded={embedded} />
      )}
    </>
  );
}
