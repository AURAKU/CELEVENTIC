"use client";

import { useMemo, useState } from "react";
import { CalendarPlus, Check, Loader2 } from "lucide-react";
import { setSmartCalendarReminder } from "@/lib/invitation/smart-calendar";
import { trackInviteEvent } from "@/lib/analytics/invite-events";
import { resolveDeceasedName } from "@/lib/invite-blueprints/funeral-invitation-copy";
import type { PageRenderContext } from "@/lib/invite-blueprints/blueprint-types";
import type { CalendarEventInput } from "@/lib/invitation/calendar-utils";
import { useLocale } from "@/components/i18n/locale-provider";

type Translate = (key: string, params?: Record<string, string | number>) => string;

function buildCalendarEvent(context: PageRenderContext, t: Translate): CalendarEventInput | null {
  const { event, category } = context;
  if (!event.startDateRaw) return null;

  const isFuneral = category === "funeral";
  const deceased = isFuneral ? resolveDeceasedName(event) : null;
  const honouree = deceased || event.title;
  const title = isFuneral ? t("invite.paged_funeral_cal_title", { name: honouree }) : event.title;

  const descriptionParts = [
    isFuneral
      ? t("invite.paged_funeral_cal_desc", { name: honouree })
      : event.description?.trim() || undefined,
    event.venueName ? t("invite.paged_cal_venue", { venue: event.venueName }) : null,
    event.landmark ? t("invite.paged_cal_landmark", { landmark: event.landmark }) : null,
  ].filter(Boolean) as string[];

  // Remind the day before, 2h before, and 30m before for funerals.
  const start = new Date(event.startDateRaw);
  const end = Number.isNaN(start.getTime())
    ? undefined
    : new Date(start.getTime() + (isFuneral ? 6 : 4) * 60 * 60 * 1000).toISOString();

  return {
    title,
    startDateRaw: event.startDateRaw,
    endDateRaw: end,
    venue: event.venueName ?? undefined,
    description: descriptionParts.join("\n"),
    reminderMinutesBefore: isFuneral ? [24 * 60, 2 * 60, 30] : [24 * 60, 60],
  };
}

/** One-tap Apple / Google / Outlook reminder (auto-detected platform). */
export function AddToCalendarBlock({ context }: { context: PageRenderContext }) {
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const { invitation, guestId, category } = context;
  const { t } = useLocale();

  const calendarEvent = useMemo(() => buildCalendarEvent(context, t), [context, t]);

  if (!calendarEvent) return null;
  const reminder = calendarEvent;

  async function handleClick() {
    if (status === "loading") return;
    setStatus("loading");

    trackInviteEvent({
      eventType: "INVITE_ACTION_CLICK",
      invitationId: invitation.id,
      guestId,
      metadata: { action: "add_to_calendar" },
    });

    const result = await setSmartCalendarReminder(reminder);
    setStatus(result.success ? "done" : "error");
    if (result.success) {
      window.setTimeout(() => setStatus("idle"), 4200);
    } else {
      window.setTimeout(() => setStatus("idle"), 2500);
    }
  }

  const label = category === "funeral" ? t("invite.paged_save_service_date") : t("invite.paged_add_to_calendar");

  return (
    <div className="flex flex-col items-center w-full">
      <button
        type="button"
        className="inv-btn inv-btn-secondary"
        onClick={() => void handleClick()}
        disabled={status === "loading"}
        aria-busy={status === "loading"}
      >
        {status === "loading" ? (
          <Loader2 size={17} className="animate-spin" aria-hidden />
        ) : status === "done" ? (
          <Check size={17} aria-hidden />
        ) : (
          <CalendarPlus size={17} aria-hidden />
        )}
        {status === "loading"
          ? t("invite.paged_saving_reminder")
          : status === "done"
            ? t("invite.paged_reminder_saved")
            : status === "error"
              ? t("invite.paged_try_again")
              : label}
      </button>
    </div>
  );
}
