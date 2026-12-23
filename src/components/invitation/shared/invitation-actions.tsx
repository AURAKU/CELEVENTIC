"use client";

import { MapPin, Phone, Share2, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ButtonStyle } from "@/lib/invitation-studio/studio-types";
import { styledInvitationButton } from "@/lib/invitation/invitation-button-styles";
import { copyText } from "@/lib/clipboard";
import { buildDirectionsUrl } from "@/lib/invitation/maps-utils";
import { SetReminderButton } from "@/components/guest-portal/set-reminder-button";
import type { CalendarEventInput } from "@/lib/invitation/calendar-utils";
import { useInvitationStaticPreview } from "@/components/invitation/invitation-static-preview";
import { useLocale } from "@/components/i18n/locale-provider";

interface InvitationActionsProps {
  event: {
    title: string;
    startDate: string;
    startDateRaw?: string;
    mapsLink: string | null;
    contactPhone: string | null;
    venueName?: string | null;
    landmark?: string | null;
  };
  pdfUrl?: string;
  variant?: "light" | "dark";
  buttonStyle?: ButtonStyle | string;
  onShare?: () => void | Promise<void>;
  /** Hide tel Contact when contact lives in a merged RSVP section */
  omitContact?: boolean;
}

export function InvitationActions({
  event,
  pdfUrl,
  variant = "light",
  buttonStyle,
  onShare,
  omitContact = false,
}: InvitationActionsProps) {
  const { t } = useLocale();
  const staticPreview = useInvitationStaticPreview();
  const btnClass = buttonStyle
    ? styledInvitationButton(buttonStyle, variant, "text-xs")
    : variant === "dark"
      ? "border-white/45 bg-transparent text-white hover:bg-white/15 hover:text-white"
      : "";

  const calendarEvent: CalendarEventInput = {
    title: event.title,
    startDateRaw: event.startDateRaw ?? event.startDate,
    venue: [event.venueName, event.landmark].filter(Boolean).join(" · ") || undefined,
  };

  const directionsUrl = buildDirectionsUrl({
    mapsLink: event.mapsLink,
    venueName: event.venueName,
    landmark: event.landmark,
  });

  async function shareInvitation() {
    if (onShare) {
      await onShare();
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: event.title, url: window.location.href });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copyText(window.location.href);
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      {directionsUrl && !staticPreview ? (
        <Button variant="outline" asChild className={btnClass}>
          <a href={directionsUrl} target="_blank" rel="noopener noreferrer">
            <MapPin className="h-4 w-4" /> {t("invite.action_maps")}
          </a>
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          disabled={!directionsUrl || staticPreview}
          className={btnClass}
          title={staticPreview ? t("invite.preview_only") : t("invite.location_not_added")}
        >
          <MapPin className="h-4 w-4" /> {t("invite.action_maps")}
        </Button>
      )}
      <div className="col-span-2">
        {staticPreview ? (
          <Button type="button" variant="outline" disabled className={`w-full ${btnClass}`}>
            {t("invite.calendar_set_reminder")}
          </Button>
        ) : (
          <SetReminderButton event={calendarEvent} variant="minimal" fullWidth />
        )}
      </div>
      {!omitContact &&
        event.contactPhone &&
        (staticPreview ? (
          <Button type="button" variant="outline" disabled className={btnClass}>
            <Phone className="h-4 w-4" /> {t("invite.action_contact")}
          </Button>
        ) : (
          <Button variant="outline" asChild className={btnClass}>
            <a href={`tel:${event.contactPhone}`}>
              <Phone className="h-4 w-4" /> {t("invite.action_contact")}
            </a>
          </Button>
        ))}
      {pdfUrl &&
        (staticPreview ? (
          <Button type="button" variant="outline" disabled className={btnClass}>
            <FileDown className="h-4 w-4" /> {t("invite.action_download_pdf")}
          </Button>
        ) : (
          <Button variant="outline" asChild className={btnClass}>
            <a href={pdfUrl} target="_blank" rel="noopener noreferrer" download>
              <FileDown className="h-4 w-4" /> {t("invite.action_download_pdf")}
            </a>
          </Button>
        ))}
      <Button
        type="button"
        variant="outline"
        disabled={staticPreview}
        onClick={() => void shareInvitation()}
        className={btnClass}
      >
        <Share2 className="h-4 w-4" /> {t("invite.action_share")}
      </Button>
    </div>
  );
}
