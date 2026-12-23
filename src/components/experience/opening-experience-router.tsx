"use client";

import type { OpeningExperienceId } from "@/lib/experience/experience-types";
import {
  getOpeningExperience,
  isEnvelopeExperience,
} from "@/lib/experience/opening-experiences";
import { EnvelopeCollectionReveal } from "@/components/experience/envelope-collection-reveal";
import { PalaceEntranceReveal } from "@/components/experience/palace-entrance-reveal";
import { ScratchReveal } from "@/components/invitation-os/reveal/scratch-reveal";
import { PassportReveal } from "@/components/invitation-os/reveal/passport-reveal";
import { GlassReveal } from "@/components/invitation-os/reveal/glass-reveal";
import { CurtainReveal } from "@/components/invitation-os/reveal/curtain-reveal";
import { ScrollUnrollReveal } from "@/components/invitation-os/reveal/scroll-unroll-reveal";
import { SwipeReveal } from "@/components/invitation-os/reveal/swipe-reveal";
import { PopReveal } from "@/components/invitation-os/reveal/pop-reveal";
import { GiftBoxReveal } from "@/components/invitation-os/reveal/gift-box-reveal";
import { LightBeamReveal } from "@/components/invitation-os/reveal/light-beam-reveal";
import { FilmCountdownReveal } from "@/components/invitation-os/reveal/film-countdown-reveal";
import { LetterUnfoldReveal } from "@/components/invitation-os/reveal/letter-unfold-reveal";
import { FlowerBloomReveal } from "@/components/invitation-os/reveal/flower-bloom-reveal";
import { ConfettiBurstReveal } from "@/components/invitation-os/reveal/confetti-burst-reveal";
import { FlipReveal } from "@/components/invitation-os/reveal/flip-reveal";
import { ZoomReveal } from "@/components/invitation-os/reveal/zoom-reveal";
import { PressHoldReveal } from "@/components/invitation-os/reveal/press-hold-reveal";
import { MagazinePageTurnReveal } from "@/components/invitation-os/reveal/magazine-page-turn-reveal";
import { CandleLightReveal } from "@/components/invitation-os/reveal/candle-light-reveal";
import { SatinBowReveal } from "@/components/invitation-os/reveal/satin-bow-reveal";
import { RingBoxReveal } from "@/components/invitation-os/reveal/ring-box-reveal";
import { ArchwayReveal } from "@/components/invitation-os/reveal/archway-reveal";
import { PetalFallReveal } from "@/components/invitation-os/reveal/petal-fall-reveal";
import {
  BlushGateReveal,
  type BlushGateOpeningCopy,
} from "@/components/invitation-os/reveal/blush-gate-reveal";
import { LuxuryFashionOpeningExperience } from "@/components/experience/luxury-fashion/luxury-fashion-opening-experience";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeFashionHouse } from "@/lib/experience/luxury-fashion/fashion-house-i18n";
import { LUXURY_FASHION_HOUSE_DEFAULTS, mergeFashionHouse } from "@/lib/experience/luxury-fashion";
import type { LuxuryFashionHouseConfig } from "@/lib/experience/luxury-fashion";
import { AureliaEditorialOpening } from "@/components/experience/aurelia-editorial/aurelia-editorial-opening";
import {
  aureliaFamilyDefaults,
  isAureliaFamilyOpening,
  mergeAureliaWedding,
} from "@/lib/experience/aurelia-editorial";
import type { AureliaWeddingConfig } from "@/lib/experience/aurelia-editorial";
import { catalogueOpeningIdentity } from "@/lib/experience/catalogue-opening-identity";
import { ReducedMotionGate, RevealKeyboardFallback } from "@/components/experience/reveal-accessibility";
import { useReducedMotion } from "framer-motion";
import { useCallback, useRef, useState } from "react";
import type { ResolvedSealStyle } from "@/lib/invitation/seal-design";

interface OpeningExperienceRouterProps {
  experienceId: OpeningExperienceId;
  guestName?: string;
  eventTitle: string;
  hostName?: string;
  musicEnabled?: boolean;
  enableSounds?: boolean;
  /** Wax-seal initials (envelope reveals). */
  sealInitials?: string;
  /** Memorial emblem for funeral wax seals. */
  sealEmblem?: string;
  /** Designed seal (color/material) + font/size/color overrides. */
  sealStyle?: ResolvedSealStyle;
  /** Editable opening copy for ceremonies that render template-authored text. */
  openingCopy?: BlushGateOpeningCopy;
  /** Organizer fashion-house DNA for the silk flagship opening. */
  fashionHouse?: LuxuryFashionHouseConfig;
  /** Organizer Aurelia wedding DNA for the ivory veil opening. */
  aureliaWedding?: Partial<AureliaWeddingConfig>;
  onComplete: () => void;
  /** Fires on the reveal start gesture (e.g. curtain tap / envelope open) for audio unlock. */
  onBegin?: () => void;
  /** Framed preview, envelope uses absolute fill instead of viewport-fixed. */
  embedded?: boolean;
  /** Catalogue tap already unlocked audio, open without a second seal tap. */
  autoOpen?: boolean;
  /** Returning guest, reveals may offer a visible, opt-in skip control. */
  allowSkip?: boolean;
  /** Funeral / memorial dove unseal ceremony. */
  ceremonialDoves?: boolean;
  /** Live honouree portrait for memorial envelopes. */
  portraitSrc?: string | null;
  /** Catalogue SKU, used only to keep a few openings off the shared reveal. */
  catalogSlug?: string | null;
  layoutSlug?: string | null;
  children?: React.ReactNode;
}

const CURTAIN_THEME_MAP: Record<string, "wedding" | "concert" | "award" | "birthday" | "corporate"> = {
  "curtain-wedding": "wedding",
  "curtain-concert": "concert",
  "curtain-award": "award",
  "curtain-birthday": "birthday",
  "curtain-corporate": "corporate",
};

export function OpeningExperienceRouter({
  experienceId,
  guestName,
  eventTitle,
  hostName,
  musicEnabled,
  enableSounds,
  sealInitials,
  sealEmblem,
  sealStyle,
  openingCopy,
  fashionHouse,
  aureliaWedding,
  onComplete,
  onBegin,
  embedded = false,
  autoOpen = false,
  allowSkip = false,
  ceremonialDoves = false,
  portraitSrc = null,
  catalogSlug = null,
  layoutSlug = null,
  children,
}: OpeningExperienceRouterProps) {
  const { t } = useLocale();
  const [revealed, setRevealed] = useState(false);
  const reducedMotion = useReducedMotion();
  /** Memorial dove ceremony always plays through an envelope mechanic. */
  const resolvedExperienceId: OpeningExperienceId =
    ceremonialDoves && !isEnvelopeExperience(experienceId)
      ? "wax-seal-black"
      : experienceId;
  const isCurtain = resolvedExperienceId.startsWith("curtain-");
  const isEnvelope = isEnvelopeExperience(resolvedExperienceId);
  /** Owns a reduced-motion path internally (short, dignified open). */
  const isBlushGate = resolvedExperienceId === "blush-gate";
  const isFashionFlagship = resolvedExperienceId === "luxury-fashion-flagship";
  const isAureliaOpening = isAureliaFamilyOpening(resolvedExperienceId);

  // Parent renders (session, i18n, media) must not mint a new callback.
  // Timer ceremonies list onComplete in their effect deps and restart forever
  // when that identity changes, so the overlay never leaves the screen.
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const complete = useCallback(() => {
    setRevealed(true);
    onCompleteRef.current();
  }, []);

  if (resolvedExperienceId === "none" || revealed) {
    return <div className="inv-portal-enter">{children}</div>;
  }

  // Curtain, envelope, and the gilded letter handle reduced-motion internally.
  // Replacing the letter with the generic gate dropped the catalogue ceremony.
  const ceremonyOwnsReducedMotion =
    isCurtain ||
    isEnvelope ||
    isBlushGate ||
    isFashionFlagship ||
    isAureliaOpening ||
    resolvedExperienceId === "letter-unfold" ||
    resolvedExperienceId === "briefing-folder";
  if (reducedMotion && !ceremonyOwnsReducedMotion) {
    return <ReducedMotionGate eventTitle={eventTitle} guestName={guestName} onComplete={complete} />;
  }

  if (isEnvelope) {
    const meta = getOpeningExperience(resolvedExperienceId);
    const theme =
      meta?.envelopeTheme ?? getOpeningExperience("wax-seal-black")?.envelopeTheme;
    if (!theme) {
      // Last-resort: still mount a sealed envelope rather than silently skipping.
      return (
        <EnvelopeCollectionReveal
          theme={{
            bodyBg: "linear-gradient(145deg, #2a2a2a 0%, #1a1a1a 100%)",
            flapGradient: "linear-gradient(180deg, #3d3d3d 0%, #1a1a1a 100%)",
            sealGradient: "linear-gradient(145deg, #D4A63A 0%, #8B6914 100%)",
            borderColor: "rgba(212,166,58,0.35)",
            accent: "#D4A63A",
            label: "Tap the seal to open",
          }}
          guestName={guestName}
          eventTitle={eventTitle}
          hostName={hostName}
          musicEnabled={musicEnabled}
          enableSounds={enableSounds}
          sealInitials={sealInitials}
          sealEmblem={sealEmblem}
          sealStyle={sealStyle}
          onBegin={onBegin}
          onComplete={complete}
          embedded={embedded}
          autoOpen={autoOpen}
          ceremonialDoves={ceremonialDoves}
          portraitSrc={portraitSrc}
        >
          {children}
        </EnvelopeCollectionReveal>
      );
    }
    return (
      <EnvelopeCollectionReveal
        theme={theme}
        guestName={guestName}
        eventTitle={eventTitle}
        hostName={hostName}
        musicEnabled={musicEnabled}
        enableSounds={enableSounds}
        sealInitials={sealInitials}
        sealEmblem={sealEmblem}
        sealStyle={sealStyle}
        onBegin={onBegin}
        onComplete={complete}
        embedded={embedded}
        autoOpen={autoOpen}
        ceremonialDoves={ceremonialDoves}
        portraitSrc={portraitSrc}
      >
        {children}
      </EnvelopeCollectionReveal>
    );
  }

  if (resolvedExperienceId === "palace-entrance") {
    return (
      <PalaceEntranceReveal
        guestName={guestName}
        eventTitle={eventTitle}
        hostName={hostName}
        onComplete={complete}
      />
    );
  }

  if (resolvedExperienceId === "blush-gate") {
    // Blush Gate owns its own seal keyboard path. Do NOT mount RevealKeyboardFallback
    // here. That "Open invitation" control called onComplete and skipped the entire
    // envelope → golden gate ceremony on live Forever Afaris invites.
    // Mount the invitation underneath so the intro can dissolve into it continuously.
    const underlayPosition = embedded ? "absolute" : "fixed";
    return (
      <>
        <div
          className={revealed ? "inv-portal-enter" : undefined}
          aria-hidden={!revealed}
          style={
            revealed
              ? undefined
              : { position: underlayPosition, inset: 0, zIndex: 0 }
          }
        >
          {children}
        </div>
        {!revealed && (
          <BlushGateReveal
            guestName={guestName}
            eventTitle={eventTitle}
            hostName={hostName}
            copy={{ ...openingCopy, monogram: openingCopy?.monogram ?? sealInitials }}
            autoOpen={autoOpen}
            allowSkip={allowSkip}
            embedded={embedded}
            onBegin={onBegin}
            onComplete={complete}
          />
        )}
      </>
    );
  }

  if (resolvedExperienceId === "luxury-fashion-flagship") {
    const house = localizeFashionHouse(
      mergeFashionHouse(LUXURY_FASHION_HOUSE_DEFAULTS, {
        ...fashionHouse,
        houseName: hostName?.trim() || fashionHouse?.houseName,
        eventTitle: eventTitle || fashionHouse?.eventTitle,
        monogram:
          openingCopy?.monogram?.trim() ||
          sealInitials?.trim() ||
          fashionHouse?.monogram,
      }),
      t
    );
    return (
      <div className={embedded ? "absolute inset-0 z-20" : "pointer-events-auto fixed inset-0 z-[70]"}>
        <LuxuryFashionOpeningExperience
          house={house}
          eventTitle={eventTitle}
          guestName={guestName}
          embedded={embedded}
          allowSkip={allowSkip}
          onBegin={onBegin}
          onComplete={complete}
        />
      </div>
    );
  }

  if (isAureliaFamilyOpening(resolvedExperienceId)) {
    const wedding = mergeAureliaWedding(
      aureliaWedding,
      aureliaFamilyDefaults(resolvedExperienceId)
    );
    return (
      <div className={embedded ? "absolute inset-0 z-20" : "pointer-events-auto fixed inset-0 z-[70]"}>
        <AureliaEditorialOpening
          monogram={
            openingCopy?.monogram?.trim() ||
            sealInitials?.trim() ||
            wedding.monogram
          }
          eventTitle={eventTitle}
          guestName={guestName}
          embedded={embedded}
          allowSkip={allowSkip}
          onBegin={onBegin}
          onComplete={complete}
        />
      </div>
    );
  }

  if (resolvedExperienceId === "archway") {
    return (
      <>
        <ArchwayReveal
          guestName={guestName}
          eventTitle={eventTitle}
          hostName={hostName}
          onComplete={complete}
        />
        <RevealKeyboardFallback onComplete={complete} embedded={embedded} />
      </>
    );
  }

  if (isCurtain) {
    return (
      <CurtainReveal
        eventTitle={eventTitle}
        guestName={guestName}
        theme={CURTAIN_THEME_MAP[resolvedExperienceId] ?? "wedding"}
        onBegin={onBegin}
        onComplete={complete}
        embedded={embedded}
        autoOpen={autoOpen}
      >
        {children}
      </CurtainReveal>
    );
  }

  switch (resolvedExperienceId) {
    case "scratch":
      return (
        <>
          <ScratchReveal guestName={guestName} eventTitle={eventTitle} onComplete={complete}>
            {children}
          </ScratchReveal>
          <RevealKeyboardFallback onComplete={complete} embedded={embedded} />
        </>
      );
    case "passport":
    case "investor-pass":
      return <PassportReveal guestName={guestName} eventTitle={eventTitle} hostName={hostName} onComplete={complete} />;
    case "glass":
      return (
        <>
          <GlassReveal guestName={guestName} eventTitle={eventTitle} onComplete={complete} />
          <RevealKeyboardFallback onComplete={complete} embedded={embedded} />
        </>
      );
    case "scroll-unroll":
      return (
        <ScrollUnrollReveal guestName={guestName} eventTitle={eventTitle} hostName={hostName} onComplete={complete} />
      );
    case "swipe-reveal":
      return (
        <>
          <SwipeReveal
            guestName={guestName}
            eventTitle={eventTitle}
            heritage={catalogueOpeningIdentity(resolvedExperienceId, catalogSlug, layoutSlug) === "kente-heritage"}
            onComplete={complete}
          />
          <RevealKeyboardFallback onComplete={complete} embedded={embedded} />
        </>
      );
    case "pop-reveal":
    case "launch-pulse":
      return (
        <PopReveal
          guestName={guestName}
          eventTitle={eventTitle}
          heritage={catalogueOpeningIdentity(resolvedExperienceId, catalogSlug, layoutSlug) === "kente-court"}
          embedded={embedded}
          onComplete={complete}
        />
      );
    case "gift-box":
      return <GiftBoxReveal guestName={guestName} eventTitle={eventTitle} onComplete={complete} />;
    case "light-beam":
      return <LightBeamReveal guestName={guestName} eventTitle={eventTitle} onComplete={complete} />;
    case "film-countdown":
      return <FilmCountdownReveal guestName={guestName} eventTitle={eventTitle} onComplete={complete} />;
    case "letter-unfold":
    case "briefing-folder":
      return (
        <LetterUnfoldReveal
          guestName={guestName}
          eventTitle={eventTitle}
          hostName={hostName}
          embedded={embedded}
          onComplete={complete}
        />
      );
    case "flower-bloom":
      return <FlowerBloomReveal guestName={guestName} eventTitle={eventTitle} onComplete={complete} />;
    case "confetti-burst":
    case "balloon-burst":
      return <ConfettiBurstReveal guestName={guestName} eventTitle={eventTitle} onComplete={complete} />;
    case "flip-reveal":
    case "agenda-flip":
      if (catalogueOpeningIdentity(resolvedExperienceId, catalogSlug, layoutSlug) === "passport") {
        return (
          <PassportReveal guestName={guestName} eventTitle={eventTitle} hostName={hostName} onComplete={complete} />
        );
      }
      return <FlipReveal guestName={guestName} eventTitle={eventTitle} onComplete={complete} />;
    case "zoom-reveal":
      return <ZoomReveal guestName={guestName} eventTitle={eventTitle} onComplete={complete} />;
    case "press-hold":
      return <PressHoldReveal guestName={guestName} eventTitle={eventTitle} onComplete={complete} />;
    case "magazine-page-turn":
      return (
        <MagazinePageTurnReveal
          guestName={guestName}
          eventTitle={eventTitle}
          hostName={hostName}
          onComplete={complete}
        />
      );
    case "candle-light":
      return (
        <CandleLightReveal
          guestName={guestName}
          eventTitle={eventTitle}
          hostName={hostName}
          onComplete={complete}
        />
      );
    case "satin-bow":
      return (
        <>
          <SatinBowReveal
            guestName={guestName}
            eventTitle={eventTitle}
            hostName={hostName}
            enableSounds={enableSounds}
            embedded={embedded}
            autoOpen={autoOpen}
            onBegin={onBegin}
            onComplete={complete}
          />
          <RevealKeyboardFallback onComplete={complete} embedded={embedded} label="Untie and open" />
        </>
      );
    case "ring-box":
      return (
        <>
          <RingBoxReveal guestName={guestName} eventTitle={eventTitle} onComplete={complete} />
          <RevealKeyboardFallback onComplete={complete} embedded={embedded} />
        </>
      );
    case "petal-fall":
      return (
        <>
          <PetalFallReveal guestName={guestName} eventTitle={eventTitle} onComplete={complete} />
          <RevealKeyboardFallback onComplete={complete} embedded={embedded} />
        </>
      );
    default:
      // Unknown/future experience id: never blank-screen. Play a sealed envelope.
      return (
        <EnvelopeCollectionReveal
          theme={
            getOpeningExperience("wax-seal-black")?.envelopeTheme ?? {
              bodyBg: "linear-gradient(145deg, #2a2a2a 0%, #1a1a1a 100%)",
              flapGradient: "linear-gradient(180deg, #3d3d3d 0%, #1a1a1a 100%)",
              sealGradient: "linear-gradient(145deg, #D4A63A 0%, #8B6914 100%)",
              borderColor: "rgba(212,166,58,0.35)",
              accent: "#D4A63A",
              label: "Tap the seal to open",
            }
          }
          guestName={guestName}
          eventTitle={eventTitle}
          hostName={hostName}
          musicEnabled={musicEnabled}
          enableSounds={enableSounds}
          sealInitials={sealInitials}
          sealEmblem={sealEmblem}
          sealStyle={sealStyle}
          onBegin={onBegin}
          onComplete={complete}
          embedded={embedded}
          autoOpen={autoOpen}
          ceremonialDoves={ceremonialDoves}
          portraitSrc={portraitSrc}
        >
          {children}
        </EnvelopeCollectionReveal>
      );
  }
}
