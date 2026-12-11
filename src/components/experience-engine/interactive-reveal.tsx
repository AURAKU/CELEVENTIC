"use client";

import { useEffect, type ReactNode } from "react";
import type { OpeningExperienceId } from "@/lib/experience/experience-types";
import { OpeningExperienceRouter } from "@/components/experience/opening-experience-router";
import { getRevealContractForOpening } from "@/lib/experience-engine/interactive-reveal-contract";
import { lockRevealScroll } from "@/lib/experience-engine/reveal-runtime";
import type { ResolvedSealStyle } from "@/lib/invitation/seal-design";
import type { BlushGateOpeningCopy } from "@/components/invitation-os/reveal/blush-gate-reveal";
import type { LuxuryFashionHouseConfig } from "@/lib/experience/luxury-fashion";
import type { AureliaWeddingConfig } from "@/lib/experience/aurelia-editorial";

interface InteractiveRevealProps {
  openingExperience: OpeningExperienceId;
  guestName?: string;
  eventTitle: string;
  hostName?: string;
  musicEnabled?: boolean;
  enableSounds?: boolean;
  /** Wax-seal initials for envelope reveals. */
  sealInitials?: string;
  /** Memorial emblem for funeral wax seals. */
  sealEmblem?: string;
  /** Designed seal (color/material) + font/size/color overrides. */
  sealStyle?: ResolvedSealStyle;
  /** Editable opening copy for template-authored ceremonies (e.g. Blush Gate). */
  openingCopy?: BlushGateOpeningCopy;
  fashionHouse?: LuxuryFashionHouseConfig;
  aureliaWedding?: Partial<AureliaWeddingConfig>;
  onComplete: () => void;
  /** User gesture that starts the reveal (audio unlock). */
  onBegin?: () => void;
  /** Framed catalogue/studio preview, absolute envelope shell. */
  embedded?: boolean;
  /** Start envelope/curtain open immediately (preview tap gesture already happened). */
  autoOpen?: boolean;
  /**
   * Guest has completed this ceremony before, reveals may offer a visible,
   * opt-in way to move along faster. Never skips anything on its own.
   */
  allowSkip?: boolean;
  /** Funeral / memorial: white doves unseal the wax, gold CTA, slower open. */
  ceremonialDoves?: boolean;
  /** Live honouree portrait for memorial envelopes. */
  portraitSrc?: string | null;
  catalogSlug?: string | null;
  layoutSlug?: string | null;
  children?: ReactNode;
}

/**
 * Shared InteractiveReveal contract wrapping OpeningExperienceRouter.
 * Existing reveals stay intact; this adds mechanic metadata + scroll lock.
 * Keyboard + reduced-motion fallthroughs live inside OpeningExperienceRouter.
 */
export function InteractiveReveal({
  openingExperience,
  guestName,
  eventTitle,
  hostName,
  musicEnabled,
  enableSounds = true,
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
  children = null,
}: InteractiveRevealProps) {
  const contract = getRevealContractForOpening(openingExperience);

  useEffect(() => {
    if (embedded) return;
    const unlock = lockRevealScroll();
    return () => {
      unlock();
    };
  }, [embedded]);

  // Harness-only: ?throwReveal=1 forces a render throw inside the reveal tree
  // so CeremonyErrorBoundary hold/recover can be proven in Playwright.
  const harnessThrow =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("throwReveal") === "1";
  if (harnessThrow) {
    throw new Error("[harness] intentional InteractiveReveal throw");
  }

  return (
    <div
      data-reveal-mechanic={contract.mechanic}
      data-reveal-hint={contract.gestureHint}
      data-reveal-keyboard={contract.supportsKeyboardFallback ? "true" : "false"}
      data-reveal-reduced-motion={contract.supportsReducedMotion ? "true" : "false"}
      className={
        embedded
          ? "interactive-reveal-root absolute inset-0 z-[120] h-full w-full min-h-full"
          : "interactive-reveal-root fixed inset-0 z-[120]"
      }
    >
      <OpeningExperienceRouter
        experienceId={contract.openingExperience}
        guestName={guestName}
        eventTitle={eventTitle}
        hostName={hostName}
        musicEnabled={musicEnabled}
        enableSounds={enableSounds}
        sealInitials={sealInitials}
        sealEmblem={sealEmblem}
        sealStyle={sealStyle}
        openingCopy={openingCopy}
        fashionHouse={fashionHouse}
        aureliaWedding={aureliaWedding}
        onComplete={onComplete}
        onBegin={onBegin}
        embedded={embedded}
        autoOpen={autoOpen}
        allowSkip={allowSkip}
        ceremonialDoves={ceremonialDoves}
        portraitSrc={portraitSrc}
        catalogSlug={catalogSlug}
        layoutSlug={layoutSlug}
      >
        {children}
      </OpeningExperienceRouter>
    </div>
  );
}
