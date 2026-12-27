"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeIx3Default } from "@/lib/invitation/ix3-default-i18n";
import { triggerHapticLight } from "@/lib/haptics";
import { playRevealSounds } from "@/lib/experience/reveal-sounds";
import type { EnvelopeVisualTheme } from "@/lib/experience/opening-experiences";
import { normalizeSealInitials } from "@/lib/invitation/vision-board";
import { EmbroideredEnvelopeFace } from "@/components/experience/embroidered-envelope-face";
import { CinematicCssEnvelopeFace } from "@/components/experience/cinematic-css-envelope-face";
import { MemorialEnvelopeFace } from "@/components/experience/memorial-envelope-face";
import { MemorialDoveUnseal } from "@/components/experience/memorial-dove-unseal";
import {
  DEFAULT_RESOLVED_SEAL_STYLE,
  type ResolvedSealStyle,
} from "@/lib/invitation/seal-design";
import { shouldEnvelopeAutoOpen } from "@/lib/experience/live-envelope-contract";
import { createCeremonyGestureBoundary } from "@/lib/experience/ceremony-gesture-boundary";

interface EnvelopeCollectionRevealProps {
  theme: EnvelopeVisualTheme;
  guestName?: string;
  eventTitle: string;
  hostName?: string;
  musicEnabled?: boolean;
  enableSounds?: boolean;
  /** Couple initials on the wax seal (e.g. "C | J"). Falls back to theme.sealIcon / ✦. */
  sealInitials?: string;
  /** Memorial emblem for funeral wax seals (e.g. ✝). Preferred over couple initials. */
  sealEmblem?: string;
  /** Designed seal (color/material) + font/size/color overrides for the wax seal text. */
  sealStyle?: ResolvedSealStyle;
  /** Fires on the open gesture, preferred music unlock path. */
  onBegin?: () => void;
  onComplete: () => void;
  /** Invitation peeks under the flap as it lifts. */
  children?: ReactNode;
  /**
   * Catalogue / studio glimpse: sealed face only, absolute fill, no open gesture.
   * Used so preview tiles show the real opening DNA before tap-to-view.
   */
  staticPreview?: boolean;
  /**
   * Framed catalogue / studio live preview, absolute fill inside the tile
   * instead of viewport-fixed (avoids zero-height collapse under CSS transforms).
   */
  embedded?: boolean;
  /**
   * Start opening on mount (catalogue / studio preview only).
   * LIVE guest invitations must never set this. PremiumInviteWrapper forces
   * false for live mounts so the sealed envelope waits for an explicit tap.
   */
  autoOpen?: boolean;
  /**
   * Funeral / memorial ceremony: white doves unseal the wax, gold CTA,
   * slower theatrical open into the invitation.
   */
  ceremonialDoves?: boolean;
  /** Live honouree portrait for memorial envelopes (replaces catalogue stock face). */
  portraitSrc?: string | null;
}

/**
 * Photoreal TM (Forever Afaris to inspired):
 * idle → unsealing (seal lifts clear) → opening (flap unfolds) → done.
 * CSS envelopes: idle → unsealing (seal lifts) → opening (flap unfolds) → done.
 */
type Phase = "idle" | "unsealing" | "opening" | "done";

/** Theatrical open for legacy CSS envelopes (now cinematic). */
export const ENVELOPE_OPEN_MS = 4800;
export const ENVELOPE_OPEN_REDUCED_MS = 750;
/** Seal-clear beat before the flap commits on CSS envelopes. */
export const ENVELOPE_CSS_UNSEAL_MS = 1700;
/** Memorial dove unseal. Slow-motion gather → grip → lift → soar. */
export const ENVELOPE_MEMORIAL_UNSEAL_MS = 5800;
/** Full memorial open: seal + doves + envelope peel into the invitation. */
export const ENVELOPE_MEMORIAL_OPEN_MS = 11200;
/**
 * Photoreal TM cinematic open (Forever Afaris timing DNA):
 * tap → seal lifts (~1.9s) → flap unfolds dramatically → invite unveils → settle.
 * Music only, no crack/pop SFX.
 */
export const ENVELOPE_PHOTO_OPEN_MS = 5600;
export const ENVELOPE_PHOTO_OPEN_REDUCED_MS = 900;
/** Seal-clear beat before the flap commits (matches Forever Afaris unseal window). */
export const ENVELOPE_PHOTO_UNSEAL_MS = 1900;
const OPEN_EASE = "cubic-bezier(0.22, 0.61, 0.18, 1)";
/** Soft luxury ease, long ease-out, no snap. */
const PHOTO_OPEN_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

function resolveSealLabel(
  sealInitials: string | undefined,
  sealEmblem: string | undefined,
  theme: EnvelopeVisualTheme
): string {
  const emblem = sealEmblem?.trim();
  if (emblem) return emblem;
  const normalized = normalizeSealInitials(sealInitials);
  if (normalized) return normalized;
  return theme.sealIcon ?? "✦";
}

/** Minimal ripple glyph, reads as "tap here" without a generic stock hand/cursor icon. */
function EnvelopeTapGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <circle cx="12" cy="12" r="3.1" fill="currentColor" />
      <circle cx="12" cy="12" r="7.4" stroke="currentColor" strokeWidth="1.3" opacity="0.55" />
      <circle cx="12" cy="12" r="11" stroke="currentColor" strokeWidth="1.1" opacity="0.28" />
    </svg>
  );
}

/**
 * Full-viewport immersive envelope, teal→navy stage, cyan frame, gold edges,
 * navy body, mustard flap, wax seal with initials. No instructional copy:
 * the envelope is the experience.
 */
export function EnvelopeCollectionReveal({
  theme,
  eventTitle,
  enableSounds,
  sealInitials,
  sealEmblem,
  sealStyle,
  onBegin,
  onComplete,
  children,
  staticPreview = false,
  embedded = false,
  autoOpen = false,
  ceremonialDoves = false,
  portraitSrc = null,
}: EnvelopeCollectionRevealProps) {
  const reduceMotion = useReducedMotion();
  const { t } = useLocale();
  /**
   * Preview/demo only. Idle has no timers. Auto-open is an explicit opt-in
   * that still enters through runOpenSequence after mount, never a silent skip.
   */
  const shouldAutoOpen = shouldEnvelopeAutoOpen({ autoOpen, staticPreview });
  /** Always mount sealed so the open transition has a from→to (autoOpen flips next frame). */
  const [phase, setPhase] = useState<Phase>("idle");
  const started = useRef(false);
  const completeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unsealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoOpenBootstrapped = useRef(false);
  /**
   * Ceremony arming boundary: mount DISARMED so Tap-to-Begin's pointer
   * sequence cannot open the seal. Arms after that sequence ends; then a
   * NEW seal pointerdown owns the gesture and its click may BEGIN.
   */
  const gestureBoundary = useRef(createCeremonyGestureBoundary());
  const sealGestureToken = useRef<number | null>(null);
  const [ceremonyArmed, setCeremonyArmed] = useState(false);

  /** Cream embroidered face, photoreal art fill + interactive seal when themed. */
  const photoreal = Boolean(theme.photoreal);
  const sealLabel = resolveSealLabel(sealInitials, sealEmblem, theme);
  const resolvedSealStyle = sealStyle ?? DEFAULT_RESOLVED_SEAL_STYLE;
  /** Cross / memorial glyph on the wax → always gold/black ceremony. */
  const memorialGlyph = /[✝✞✟✠❦]/.test(sealLabel);
  const memorial =
    Boolean(ceremonialDoves) ||
    Boolean(sealEmblem?.trim()) ||
    memorialGlyph ||
    /funeral|memorial|homegoing|loving memory|rites for|one week/i.test(eventTitle);
  const openEase = photoreal ? PHOTO_OPEN_EASE : OPEN_EASE;
  const cssUnsealMs = memorial ? ENVELOPE_MEMORIAL_UNSEAL_MS : ENVELOPE_CSS_UNSEAL_MS;
  const durationMs = reduceMotion
    ? photoreal
      ? ENVELOPE_PHOTO_OPEN_REDUCED_MS
      : ENVELOPE_OPEN_REDUCED_MS
    : memorial
      ? ENVELOPE_MEMORIAL_OPEN_MS
      : photoreal
        ? ENVELOPE_PHOTO_OPEN_MS
        : ENVELOPE_OPEN_MS;
  /** Slow whole-stamp lift; photoreal + CSS both use a dedicated unseal beat. */
  const sealDurationMs = reduceMotion
    ? photoreal
      ? 420
      : 280
    : memorial
      ? ENVELOPE_MEMORIAL_UNSEAL_MS
      : photoreal
        ? ENVELOPE_PHOTO_UNSEAL_MS
        : cssUnsealMs;
  const unsealMs = memorial
    ? ENVELOPE_MEMORIAL_UNSEAL_MS
    : photoreal
      ? ENVELOPE_PHOTO_UNSEAL_MS
      : cssUnsealMs;
  /**
   * Photoreal: flap peels softly during unseal, then commits after the seal clears.
   * CSS envelopes: flap follows after the seal float.
   */
  const flapDelayMs = reduceMotion
    ? 0
    : photoreal
      ? 0
      : Math.round(sealDurationMs * 0.55);
  const isUnsealing = phase === "unsealing";
  const isEnvelopeOpening = phase === "opening";
  const isOpening = isUnsealing || isEnvelopeOpening;
  const ctaAccent = memorial ? "#E0B84A" : theme.accent;
  const stageBase = memorial
    ? "linear-gradient(180deg, #050505 0%, #0c0b09 42%, #16130e 100%)"
    : photoreal
      ? "#ebe2d6"
      : theme.stageBg ?? "#050a12";
  /** Memorial: charcoal paper + gold. No teal CTA, no white envelope stage. */
  const visualTheme = memorial
    ? {
        ...theme,
        accent: ctaAccent,
        bodyBg:
          "linear-gradient(145deg, #1c1914 0%, #100e0c 48%, #1a1712 100%)",
        flapGradient:
          "linear-gradient(180deg, #2c261c 0%, #1a1610 52%, #12100c 100%)",
        borderColor: "rgba(224, 184, 74, 0.38)",
        stageBg: stageBase,
        frameColor: "rgba(224, 184, 74, 0.62)",
        outerEdgeColor: "rgba(201, 162, 39, 0.4)",
        sealGradient:
          theme.sealGradient ??
          "linear-gradient(145deg, #E8C56A 0%, #A67C1F 42%, #6B4E12 100%)",
        label: "Tap to OPEN INVITATION",
        kente: false,
      }
    : theme;

  const clearOpenTimers = useCallback(() => {
    if (completeTimer.current) {
      clearTimeout(completeTimer.current);
      completeTimer.current = null;
    }
    if (unsealTimer.current) {
      clearTimeout(unsealTimer.current);
      unsealTimer.current = null;
    }
  }, []);

  const finish = useCallback(() => {
    clearOpenTimers();
    setPhase("done");
    onComplete();
  }, [clearOpenTimers, onComplete]);

  /**
   * Opening window after the seal clears. Peek transitions must finish inside
   * this budget so the portal handoff never remounts mid-clip.
   */
  const openPhaseMs = Math.max(900, durationMs - (reduceMotion ? 0 : unsealMs));

  /** Staged open: seal lifts clear → flap unfolds → invite unveils. */
  const runOpenSequence = useCallback(() => {
    clearOpenTimers();
    if (!reduceMotion) {
      setPhase("unsealing");
      unsealTimer.current = setTimeout(() => {
        setPhase("opening");
      }, unsealMs);
      // Slight settle after peek transitions complete, then hand off cleanly.
      completeTimer.current = setTimeout(finish, durationMs + (memorial ? 280 : 80));
      return;
    }
    setPhase("opening");
    completeTimer.current = setTimeout(finish, durationMs + 80);
  }, [clearOpenTimers, durationMs, finish, memorial, reduceMotion, unsealMs]);

  const beginOpen = useCallback(() => {
    if (staticPreview || started.current || phase !== "idle") return;
    started.current = true;
    triggerHapticLight();
    // Unlock template music on the gesture, photoreal TM is music-only (no crack/pop SFX).
    onBegin?.();
    if (enableSounds && !photoreal) {
      playRevealSounds(true);
    }
    runOpenSequence();
  }, [enableSounds, onBegin, phase, photoreal, runOpenSequence, staticPreview]);

  const onSealPointerDown = useCallback(() => {
    sealGestureToken.current = gestureBoundary.current.noteSealPointerDown();
  }, []);

  const onSealClick = useCallback(() => {
    if (!gestureBoundary.current.mayOpenFromSealClick(sealGestureToken.current)) {
      sealGestureToken.current = null;
      return;
    }
    sealGestureToken.current = null;
    beginOpen();
  }, [beginOpen]);

  const onSealKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      if (!gestureBoundary.current.mayOpenFromKeyboard()) return;
      beginOpen();
    },
    [beginOpen]
  );

  useEffect(() => {
    return () => {
      clearOpenTimers();
    };
  }, [clearOpenTimers]);

  // Arm only after the prior Tap-to-Begin gesture is fully quiet.
  useEffect(() => {
    if (staticPreview || shouldAutoOpen) {
      setCeremonyArmed(true);
      return;
    }
    setCeremonyArmed(false);
    const boundary = createCeremonyGestureBoundary({
      onArmed: () => setCeremonyArmed(true),
    });
    gestureBoundary.current = boundary;
    return boundary.mountDisarmed();
  }, [staticPreview, shouldAutoOpen]);

  /**
   * Catalogue “Tap to open envelope” already happened.
   * Paint one sealed frame, then open so CSS / motion transitions actually run.
   * Music unlock runs immediately (sticky activation from the affordance tap).
   */
  useEffect(() => {
    if (!shouldAutoOpen || autoOpenBootstrapped.current) return;
    autoOpenBootstrapped.current = true;
    if (started.current) return;
    started.current = true;
    triggerHapticLight();
    onBegin?.();
    if (enableSounds && !photoreal) {
      playRevealSounds(true);
    }
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        runOpenSequence();
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [shouldAutoOpen, onBegin, enableSounds, photoreal, runOpenSequence]);

  // Keyboard open only via the focused seal button (onSealKeyDown), never a
  // window-level listener that can swallow a held Space/Enter from Tap to Begin.

  /** Must beat portal `.invite-viewport-live { z-index: 50 }`, never reuse that class here. */
  const shellZIndex = staticPreview ? undefined : embedded ? 100 : 200;

  if (phase === "done") {
    // Keep a non-interactive exit shell for one paint so portal handoff can
    // claim the viewport without a blank flash or leftover hit target.
    return (
      <div
        className={
          embedded
            ? "absolute inset-0 pointer-events-none"
            : "fixed inset-0 pointer-events-none"
        }
        style={{ zIndex: shellZIndex ?? 200 }}
        data-envelope-phase="done"
        aria-hidden
      />
    );
  }

  const shellClass = staticPreview
    ? "absolute inset-0 overflow-hidden pointer-events-none"
    : embedded
      ? "absolute inset-0 overflow-hidden"
      : "fixed inset-0 overflow-hidden";

  return (
    <div
      className={shellClass}
      data-envelope-phase={phase}
      data-envelope-auto-open={shouldAutoOpen ? "true" : "false"}
      style={{
        zIndex: shellZIndex,
        background:
          isEnvelopeOpening
            ? "transparent"
            : stageBase,
        transition: "background 700ms cubic-bezier(0.22, 1, 0.36, 1)",
        perspective: reduceMotion ? undefined : "1600px",
        perspectiveOrigin: "50% 18%",
        /* Ensure absolute/fixed children have a real box in framed previews. */
        minHeight: staticPreview || embedded ? "100%" : undefined,
        height: staticPreview || embedded ? "100%" : undefined,
        width: staticPreview || embedded ? "100%" : undefined,
      }}
      role={staticPreview ? "img" : "dialog"}
      aria-modal={staticPreview ? undefined : true}
      aria-label={
        isOpening
          ? t("invite.seal_opening_aria", { title: eventTitle })
          : t("invite.seal_sealed_aria", { title: eventTitle })
      }
    >
      {/* Invitation peeks underneath as the envelope opens.
          Prefer children when provided; otherwise the parent mounts the
          portal as a sibling underlay (avoids remount blank on handoff). */}
      {children ? (
      <div
        className="absolute inset-0 z-0"
        style={{
          opacity: isEnvelopeOpening ? 1 : 0,
          transform: isEnvelopeOpening
            ? "translateY(0) scale(1)"
            : reduceMotion
              ? "translateY(0) scale(1)"
              : memorial
                ? "translateY(-10%) scale(0.99)"
                : "translateY(6%) scale(0.965)",
          clipPath: reduceMotion
            ? undefined
            : isEnvelopeOpening
              ? "inset(0 0 0 0)"
              : memorial
                ? "inset(0 0 100% 0)"
                : undefined,
          // Memorial peek transitions MUST finish inside openPhaseMs so the
          // portal remount never inherits a half-open clip (blank handoff).
          transition: memorial
            ? `opacity ${Math.round(openPhaseMs * 0.5)}ms cubic-bezier(0.22, 1, 0.36, 1) ${Math.round(
                openPhaseMs * 0.06
              )}ms, transform ${Math.round(openPhaseMs * 0.72)}ms cubic-bezier(0.22, 1, 0.36, 1) ${Math.round(
                openPhaseMs * 0.05
              )}ms, clip-path ${Math.round(openPhaseMs * 0.7)}ms cubic-bezier(0.22, 1, 0.36, 1) ${Math.round(
                openPhaseMs * 0.06
              )}ms`
            : `opacity ${Math.min(
                durationMs,
                photoreal ? 2200 : 2000
              )}ms ${photoreal ? PHOTO_OPEN_EASE : openEase} ${
                photoreal
                  ? Math.round((durationMs - ENVELOPE_PHOTO_UNSEAL_MS) * 0.2)
                  : Math.round((durationMs - cssUnsealMs) * 0.18)
              }ms, transform ${
                photoreal ? Math.round(durationMs - ENVELOPE_PHOTO_UNSEAL_MS) : Math.round(durationMs - cssUnsealMs)
              }ms ${openEase} ${
                photoreal
                  ? Math.round((durationMs - ENVELOPE_PHOTO_UNSEAL_MS) * 0.15)
                  : Math.round((durationMs - cssUnsealMs) * 0.14)
              }ms`,
          pointerEvents: "none",
        }}
        aria-hidden
      >
        {children}
      </div>
      ) : null}
      {memorial ? (
        <MemorialEnvelopeFace
          eventTitle={eventTitle}
          sealLabel={sealLabel}
          portraitSrc={portraitSrc}
          isUnsealing={isUnsealing}
          isOpening={isEnvelopeOpening}
          reduceMotion={Boolean(reduceMotion)}
          durationMs={durationMs}
          sealDurationMs={sealDurationMs}
          fitContainer={staticPreview}
        />
      ) : photoreal ? (
        <EmbroideredEnvelopeFace
          theme={visualTheme}
          sealLabel={sealLabel}
          eventTitle={eventTitle}
          isUnsealing={isUnsealing}
          isOpening={isEnvelopeOpening}
          reduceMotion={Boolean(reduceMotion)}
          durationMs={durationMs}
          sealDurationMs={sealDurationMs}
          flapDelayMs={flapDelayMs}
          openEase={openEase}
          fitContainer={staticPreview}
          sealStyle={resolvedSealStyle}
          ceremonialFlyaway={false}
        />
      ) : (
        <CinematicCssEnvelopeFace
          theme={visualTheme}
          sealLabel={sealLabel}
          eventTitle={eventTitle}
          isUnsealing={isUnsealing}
          isOpening={isEnvelopeOpening}
          reduceMotion={Boolean(reduceMotion)}
          durationMs={durationMs}
          sealDurationMs={sealDurationMs}
          sealStyle={resolvedSealStyle}
          fitContainer={staticPreview}
          ceremonialFlyaway={false}
        />
      )}

      <MemorialDoveUnseal
        active={memorial && isOpening && !reduceMotion}
        durationSec={ENVELOPE_MEMORIAL_UNSEAL_MS / 1000 + 2.2}
      />

      {/*
        Guided tap affordance, the envelope/seal itself IS the control, but a
        guest who has never seen this ceremony before shouldn't have to guess
        that it's interactive. Uses the theme's own copy ("Tap the seal to
        open", "Press the wax seal", ...) so every envelope variant stays on
        brand instead of one generic instruction.
      */}
      {!staticPreview && !shouldAutoOpen && (
        <div
          className="absolute inset-x-0 z-30 flex justify-center pointer-events-none px-6"
          style={{
            bottom: memorial
              ? "max(1.15rem, calc(env(safe-area-inset-bottom, 0px) + 0.85rem))"
              : "max(2.5rem, calc(env(safe-area-inset-bottom, 0px) + 2rem))",
            opacity: isOpening ? 0 : 1,
            transform: isOpening ? "translateY(10px)" : "translateY(0)",
            transition: "opacity 320ms ease, transform 320ms ease",
          }}
          aria-hidden
        >
          <span
            className={`inline-flex items-center gap-2.5 rounded-full border px-5 py-2.5 shadow-[0_10px_36px_rgba(0,0,0,0.35)] ${
              reduceMotion ? "" : memorial ? "inv-memorial-tap-glow" : "inv-tap-hint-pulse"
            }`}
            style={
              memorial
                ? {
                    borderColor: "color-mix(in srgb, #E0B84A 70%, transparent)",
                    background:
                      "linear-gradient(135deg, rgba(10,10,10,0.92) 0%, rgba(28,22,14,0.88) 100%)",
                    color: "#F7EFD8",
                    fontFamily: "var(--font-cinzel), 'Cinzel', serif",
                    fontSize: "0.72rem",
                    fontWeight: 600,
                    letterSpacing: "0.22em",
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                    boxShadow:
                      "0 0 0 1px color-mix(in srgb, #E0B84A 25%, transparent), 0 12px 40px rgba(0,0,0,0.4)",
                  }
                : {
                    borderColor: `color-mix(in srgb, ${ctaAccent} 55%, transparent)`,
                    background: "rgba(4, 10, 16, 0.4)",
                    color: ctaAccent,
                    fontFamily: "var(--font-cinzel), 'Cinzel', serif",
                    fontSize: "0.62rem",
                    fontWeight: 600,
                    letterSpacing: "0.26em",
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                    backdropFilter: "blur(8px)",
                  }
            }
          >
            <EnvelopeTapGlyph />
            {localizeIx3Default(visualTheme.label || "Tap to open", t)}
          </span>
        </div>
      )}

      {/* Full-area hit target, seal/envelope IS the control; the chip above just labels it */}
      {!staticPreview && !shouldAutoOpen && phase === "idle" && (
        <button
          type="button"
          data-envelope-seal="true"
          data-ceremony-armed={ceremonyArmed ? "true" : "false"}
          onPointerDown={onSealPointerDown}
          onClick={onSealClick}
          onKeyDown={onSealKeyDown}
          className={`absolute inset-0 z-40 touch-manipulation bg-transparent border-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-12px] ${
            memorial
              ? "focus-visible:outline-[#E0B84A]/85"
              : "focus-visible:outline-[#D4A63A]/85"
          }`}
          aria-label={
            visualTheme.label
              ? t("invite.seal_open_aria", { label: localizeIx3Default(visualTheme.label, t) })
              : t("invite.seal_open_aria", { label: t("invite.seal_tap_open_short") })
          }
        />
      )}
    </div>
  );
}
