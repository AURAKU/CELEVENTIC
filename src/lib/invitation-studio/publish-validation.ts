import type { InvitationDesignConfig } from "@/types/invitation-design";
import type { MusicSelection } from "@/lib/music/music-types";
import { DEFAULT_HUB_TABS } from "@/lib/experience/experience-types";
import { validateMusicSelection } from "@/lib/music/validate-selection";
import { heroUrlFromDesign } from "@/lib/invitation/studio-media-utils";
import {
  enabledTabsFromScenes,
  mergeScenesWithTabs,
} from "@/lib/invitation-studio/studio-scenes";
import {
  isStudioButtonActionMapped,
  STUDIO_BUTTON_ACTION_OPTIONS,
  studioButtonActionLabel,
} from "@/lib/experience-engine/action-registry";
import {
  hostChecklistLabelForEventType,
  isFuneralEventType,
} from "@/lib/invitation/catalog-event-type";

export type PublishCheckSeverity = "error" | "warning" | "ok";

export interface PublishCheckItem {
  id: string;
  label: string;
  severity: PublishCheckSeverity;
  detail?: string;
}

export interface StudioPublishContext {
  design: InvitationDesignConfig;
  eventTitle?: string | null;
  eventDate?: string | Date | null;
  hostName?: string | null;
  eventType?: string | null;
  deceasedName?: string | null;
  galleryUrls?: string[];
  musicSelection?: MusicSelection | null;
  mapsLink?: string | null;
  venueName?: string | null;
}

/**
 * Pre-publish checklist for Invitation Studio.
 * Errors block navigation; warnings are advisory.
 */
export function buildPublishChecklist(ctx: StudioPublishContext): PublishCheckItem[] {
  const items: PublishCheckItem[] = [];
  const title = ctx.eventTitle?.trim();
  const host = ctx.hostName?.trim();
  const deceased = ctx.deceasedName?.trim();
  const gallery = ctx.galleryUrls ?? [];
  const hero = heroUrlFromDesign(ctx.design);
  const experience = ctx.design.experience;
  const scenes = mergeScenesWithTabs(
    experience?.scenes,
    experience?.enabledTabs ?? DEFAULT_HUB_TABS,
    ctx.eventType
  );
  const tabs = experience?.scenes?.length
    ? enabledTabsFromScenes(scenes)
    : (experience?.enabledTabs ?? DEFAULT_HUB_TABS);
  const opening =
    experience?.openingExperience ??
    ctx.design.studio?.revealMode ??
    null;

  items.push({
    id: "title",
    label: "Event title",
    severity: title ? "ok" : "error",
    detail: title ? title : "Add an event title in Details before publishing.",
  });

  if (isFuneralEventType(ctx.eventType)) {
    items.push({
      id: "deceased",
      label: "Deceased name",
      severity: deceased ? "ok" : "error",
      detail: deceased
        ? deceased
        : "Add the deceased name in Details before publishing.",
    });
  }

  items.push({
    id: "host",
    label: hostChecklistLabelForEventType(ctx.eventType),
    severity: host ? "ok" : "warning",
    detail: host ? host : "Guests see the host name on the invite. Worth filling in.",
  });

  // Studio preview labels a missing date "TBD". That string is truthy, but it is
  // not a ceremony date, and neither is a blank or unparseable value.
  const dateComplete = ceremonyDateIsComplete(ctx.eventDate);
  items.push({
    id: "date",
    label: "Event date",
    severity: dateComplete ? "ok" : "warning",
    detail: dateComplete
      ? "Date set"
      : "Countdown and calendar work best with a date.",
  });

  const hasMedia = Boolean(hero) || gallery.length > 0;
  items.push({
    id: "media",
    label: "Cover or gallery photos",
    severity: hasMedia ? "ok" : "warning",
    detail: hasMedia
      ? hero
        ? "Cover media ready"
        : `${gallery.length} gallery photo${gallery.length === 1 ? "" : "s"}`
      : "Upload a cover or gallery photos for a richer invite.",
  });

  items.push({
    id: "sections",
    label: "Visible sections",
    severity: tabs.includes("invitation") ? "ok" : "error",
    detail: tabs.includes("invitation")
      ? `${tabs.length} section${tabs.length === 1 ? "" : "s"} visible`
      : "Keep at least the Hero / Invitation section visible.",
  });

  items.push({
    id: "opening",
    label: "Opening experience",
    severity: opening ? "ok" : "warning",
    detail: opening ? String(opening) : "Choose how guests open the invite.",
  });

  if (ctx.musicSelection?.url) {
    const musicErr = validateMusicSelection(ctx.musicSelection);
    items.push({
      id: "music",
      label: "Background music",
      severity: musicErr ? "error" : "ok",
      detail: musicErr ?? ctx.musicSelection.title ?? "Track ready",
    });
  } else {
    items.push({
      id: "music",
      label: "Background music",
      severity: "warning",
      detail: "Optional. Library or upload makes the experience feel premium.",
    });
  }

  items.push({
    id: "template",
    label: "Template layout",
    severity: ctx.design.layout ? "ok" : "error",
    detail: ctx.design.layout ?? "Select a template layout.",
  });

  // Action Registry. Every configured button slot must be a known mapped id
  const buttonActions = experience?.buttonActions;
  const slots: Array<{ key: "primary" | "secondary" | "tertiary"; value?: string }> = [
    { key: "primary", value: buttonActions?.primary ?? "rsvp" },
    { key: "secondary", value: buttonActions?.secondary ?? "calendar" },
    { key: "tertiary", value: buttonActions?.tertiary ?? "share" },
  ];
  const unmapped = slots.filter((s) => s.value && !isStudioButtonActionMapped(s.value));
  const primaryHidden = slots[0].value === "none";
  if (unmapped.length > 0) {
    items.push({
      id: "button-actions",
      label: "Button actions",
      severity: "error",
      detail: `Unmapped action(s): ${unmapped.map((u) => u.key).join(", ")}. Pick a registry action or Hidden.`,
    });
  } else if (primaryHidden) {
    items.push({
      id: "button-actions",
      label: "Button actions",
      severity: "error",
      detail: "Primary button cannot be Hidden. Map it to RSVP, Save Date, or another Action Registry key.",
    });
  } else {
    const labels = slots
      .filter((s) => s.value && s.value !== "none")
      .map((s) => studioButtonActionLabel(s.value!));
    items.push({
      id: "button-actions",
      label: "Button actions",
      severity: "ok",
      detail: labels.length
        ? labels.join(" · ")
        : STUDIO_BUTTON_ACTION_OPTIONS[0].label,
    });
  }

  if (tabs.includes("venue")) {
    const hasVenue = Boolean(ctx.venueName?.trim() || ctx.mapsLink?.trim());
    items.push({
      id: "venue",
      label: "Venue / directions",
      severity: hasVenue ? "ok" : "warning",
      detail: hasVenue
        ? ctx.mapsLink
          ? "Venue section has directions"
          : "Venue name set. Add a maps link for Directions"
        : "Venue section is on. Add a venue name or maps link in Details.",
    });
  }

  if (tabs.includes("gallery") && gallery.length === 0 && !hero) {
    items.push({
      id: "gallery-section",
      label: "Gallery section",
      severity: "warning",
      detail: "Gallery is visible but empty. Upload photos or hide the section.",
    });
  }

  return items;
}

const MONTH_NUMBER: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

/** A stored ceremony date the checklist can honestly mark complete. */
function ceremonyDateIsComplete(value: StudioPublishContext["eventDate"]): boolean {
  if (value instanceof Date) return Number.isFinite(value.getTime());
  if (typeof value !== "string") return false;
  const raw = value.trim();
  if (!raw || /^t\.?b\.?d\.?$/i.test(raw)) return false;
  return isIsoCeremonyDate(raw) || isCalendarCeremonyDate(raw);
}

function isIsoCeremonyDate(raw: string): boolean {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/i.exec(
      raw
    );
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isRealCalendarDay(year, month, day)) return false;
  if (match[4] == null) return true;
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] == null ? 0 : Number(match[6]);
  if (hour > 23 || minute > 59 || second > 59) return false;
  return Number.isFinite(Date.parse(raw));
}

function isCalendarCeremonyDate(raw: string): boolean {
  const numeric = /^(\d{1,4})[\/.-](\d{1,2})[\/.-](\d{1,4})$/.exec(raw);
  if (numeric) return numericCalendarIsReal(numeric[1], numeric[2], numeric[3]);

  const dayFirst = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\.?,?\s+(\d{4})$/.exec(raw);
  if (dayFirst) {
    const month = MONTH_NUMBER[dayFirst[2].toLowerCase()];
    return month != null && isRealCalendarDay(Number(dayFirst[3]), month, Number(dayFirst[1]));
  }

  const monthFirst = /^([A-Za-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/.exec(raw);
  if (monthFirst) {
    const month = MONTH_NUMBER[monthFirst[1].toLowerCase()];
    return month != null && isRealCalendarDay(Number(monthFirst[3]), month, Number(monthFirst[2]));
  }

  return false;
}

function numericCalendarIsReal(first: string, second: string, third: string): boolean {
  const a = Number(first);
  const b = Number(second);
  const c = Number(third);
  if (first.length === 4) return isRealCalendarDay(a, b, c);
  if (third.length !== 4) return false;
  const monthDay = a <= 12 && isRealCalendarDay(c, a, b);
  const dayMonth = b <= 12 && isRealCalendarDay(c, b, a);
  if (a > 12) return dayMonth;
  if (b > 12) return monthDay;
  return monthDay || dayMonth;
}

function isRealCalendarDay(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function publishChecklistBlocks(items: PublishCheckItem[]): boolean {
  return items.some((i) => i.severity === "error");
}

export function publishChecklistSummary(items: PublishCheckItem[]): {
  errors: number;
  warnings: number;
  ok: number;
} {
  return {
    errors: items.filter((i) => i.severity === "error").length,
    warnings: items.filter((i) => i.severity === "warning").length,
    ok: items.filter((i) => i.severity === "ok").length,
  };
}
