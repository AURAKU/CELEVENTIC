"use client";

import { EventPicker } from "@/components/dashboard/event-picker";
import { useEventContext } from "@/hooks/use-event-context";
import { PageLoader } from "@/components/ui/page-loader";
import { Card, CardContent } from "@/components/ui/card";
import { SeatingStudioClient } from "@/components/seating/seating-studio-client";
import { useLocale } from "@/components/i18n/locale-provider";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export default function SeatingDashboardPage() {
  const { t } = useLocale();
  const { events, eventId, setEventId, loading: eventsLoading } = useEventContext();

  if (eventsLoading) return <PageLoader label={t("dashboard.seat_loading_events")} className="min-h-[40vh]" />;

  return (
    <div className="space-y-6" data-tour="seating-plan">
      <AppFamilyNav family="events" />
      <EventPicker events={events} value={eventId} onChange={setEventId} />

      {!eventId ? (
        <Card>
          <CardContent className="py-12 text-center text-slate-500">
            {t("dashboard.seat_select")}
          </CardContent>
        </Card>
      ) : (
        <div data-tour="seating-assign">
          <div data-tour="seating-publish" className="sr-only" aria-hidden>
            {t("dashboard.seat_publish")}
          </div>
          <SeatingStudioClient eventId={eventId} />
        </div>
      )}
    </div>
  );
}
