import type { PlaceCardViewData } from "@/lib/invitation-features/place-card";

export type InvitationLayoutSlug =
  | "classic-gold"
  | "arch-green"
  | "rustic-lace"
  | "boho-hexagon"
  | "luxury-rings"
  | "custom-media"
  | "passport-luxe"
  | "glass-acrylic"
  | "floral-garden"
  | "royal-emerald-wedding"
  | "midnight-velvet-reception"
  | "kente-heritage-union"
  | "floral-garden-romance"
  | "passport-destination-wedding"
  | "crystal-acrylic-luxury"
  | "golden-islamic-nikkah"
  | "memorial-candle-tribute"
  | "neon-celebration-party"
  | "corporate-prestige-summit"
  | "luxury-fashion-flagship"
  | "traditional-marriage-ceremony"
  | "forever-afaris-wedding"
  | "aurelia-editorial-wedding"
  | "seraphine-champagne-wedding"
  /** Experience 3.0 native reference layouts (new slugs — never historically used). */
  | "ix3-editorial-wedding"
  | "ix3-brand-launch"
  | "ix3-memorial"
  | "ix3-heritage-marriage"
  | "ix3-birthday-celebration"
  | "ix3-corporate-gala"
  | "ix3-concert-night"
  | "ix3-graduation"
  | "ix3-baby-shower";

export type MediaType = "image" | "video" | "pdf";

export interface InvitationMediaAsset {
  url: string;
  type: MediaType;
  /**
   * `intro` is the pre-invite welcome photo shown full-bleed behind the
   * soft-intro / "BEGIN" gate, never the hero, gallery, or page background.
   * `share` is the social / copy-link portrait. It never replaces the gallery.
   */
  role: "hero" | "background" | "reference" | "attachment" | "intro" | "share";
  name?: string;
  /** Video-only, additive metadata from the processing pipeline (src/lib/video/video-processor.ts). */
  posterUrl?: string | null;
  thumbnailUrl?: string | null;
  /** Private original upload, never rendered directly, kept for reprocessing/audit. */
  originalUrl?: string | null;
  status?: "READY" | "PROCESSING" | "FAILED";
  durationSeconds?: number | null;
  width?: number | null;
  height?: number | null;
}

export interface InvitationDesignColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  text: string;
}

import type { InvitationStudioConfig } from "@/lib/invitation-studio/studio-types";
import type { EventExperienceConfig } from "@/lib/experience/experience-types";
import type { InvitationThemeTokens } from "@/lib/invitation-theme/theme-types";

export interface InvitationDesignConfig {
  layout: InvitationLayoutSlug;
  /** Catalogue SKU when the invitation is not tied to a template row. */
  catalogSlug?: string | null;
  /**
   * Visual layout generation. Omitted / 1 = protected current renderer (Studio 3 must not alter).
   * Values ≥ 2 opt into Studio 3 versioned experiences. Existing invites stay on v1 forever unless
   * an organizer explicitly switches (never auto-migrated).
   */
  layoutVersion?: number;
  colors: InvitationDesignColors;
  /** Studio 2.0 token theme; when present, `colors`/`fonts` derive from it and the paged viewer activates */
  theme?: InvitationThemeTokens;
  themeId?: string;
  /** Studio 2.0 page blueprint id (see src/lib/invite-blueprints) */
  blueprintId?: string;
  /** Viral-footer referral attribution captured at order creation */
  attribution?: { ref: string; source: string };
  fonts?: {
    heading?: string;
    script?: string;
    body?: string;
    /** Small tracked uppercase label font (e.g. Traditional Marriage "WITH GRATITUDE"). */
    eyebrow?: string;
    /** Id of the applied font preset from invitation-theme/font-presets, for Studio UI highlighting only. */
    presetId?: string;
  };
  media?: InvitationMediaAsset[];
  /**
   * Durable Studio intent: the organizer explicitly removed the invitation
   * hero. Prevents legacy cover/gallery fallbacks from putting it back.
   */
  heroCleared?: boolean;
  animation?: "fade" | "parallax" | "ken-burns" | "none";
  ornament?: "gold-frame" | "vine" | "lace" | "floral" | "hexagon" | "none";
  introText?: string;
  buildMode?: "template" | "inspired" | "similar" | "improved";
  studio?: InvitationStudioConfig;
  experience?: EventExperienceConfig;
}

export interface InvitationEventData {
  title: string;
  hostName: string;
  description: string | null;
  startDate: string;
  startDateRaw?: string;
  venueName: string | null;
  landmark: string | null;
  mapsLink: string | null;
  contactPhone: string | null;
  dressCode: string | null;
  coverImageUrl?: string | null;
  /** Uploaded QR-center photograph. Template stock is never stored here for guest QRs. */
  qrCenterImageUrl?: string | null;
  /** Funeral order field. Preferred memorial headline when set. */
  deceasedName?: string | null;
}

/**
 * Guest Entry Pass payload rendered at the bottom of a published invitation.
 * Present only when the event has QR admission enabled and the invite has been
 * personalised for a guest/party.
 */
export interface GuestEntryPassData {
  /** Signed, opaque pass token. The QR payload. Never a database id. */
  token: string;
  code: string;
  displayName: string;
  /** Kept for callers; capacity copy lives on the place card only. */
  partySize?: number;
  /** @deprecated Guest-facing admission counts are never shown on the pass. */
  admittedCount?: number;
  status: string;
  instructions?: string | null;
  /** @deprecated Table/seat belong on the place card when assigned. */
  tableNumber?: string | null;
  /** @deprecated Table/seat belong on the place card when assigned. */
  seatLabel?: string | null;
  allowDownload: boolean;
  allowPrint: boolean;
  /** @deprecated Party-size chips are never shown on the guest entry pass. */
  showPartySize?: boolean;
}

export interface InvitationRenderProps {
  invitation: {
    id: string;
    name: string;
    message: string | null;
    uniqueLink: string;
  };
  event: InvitationEventData;
  design: InvitationDesignConfig;
  guestId?: string;
  guestName?: string;
  qrDataUrl?: string;
  /** Guest-visible 4-digit gate code (under invitation QR) */
  admissionManualCode?: string | null;
  /** Functional admission QR (preferred over invite QR for gate) */
  admissionQrDataUrl?: string | null;
  /** Assigned table number for personalized invites */
  seatTable?: string | null;
  /** Assigned seat label for personalized invites */
  seatLabel?: string | null;
  /** Per-event Album upload URL (unique QR destination) */
  memoryUploadUrl?: string | null;
  /** Shared guest album gallery URL */
  memoryAlbumUrl?: string | null;
  /** QR image for Album upload */
  memoryUploadQrImageUrl?: string | null;
  /** Guest Entry Pass. Rendered as the closing section of the invitation. */
  entryPass?: GuestEntryPassData | null;
  /**
   * Personalised Place Card. Rendered above the entry pass on every template.
   * Resolved server-side by `resolvePlaceCard`; null when the organiser turned
   * it off or the invitation has nobody assigned to it.
   */
  placeCard?: PlaceCardViewData | null;
  /**
   * Heads this invitation admits (organiser allowance). Used by RSVP party-slot
   * controls even when the place-card feature is off.
   */
  partyAllowance?: number;
  /**
   * Existing RSVP for this personalized guest. Keeps Kindly Respond on thank-you
   * across refresh / reopen instead of re-opening Accept.
   */
  initialRsvpStatus?: "ACCEPTED" | "DECLINED" | "MAYBE" | null;
  /** Confirmed attending heads when `initialRsvpStatus` is ACCEPTED. */
  initialAttendingCount?: number | null;
  /**
   * Partial admission → Event Access CTA above the entry-pass QR.
   */
  partyAdmission?: {
    admittedCount: number;
    allowance: number;
    state?: string | null;
    companionHref: string;
  } | null;
}
