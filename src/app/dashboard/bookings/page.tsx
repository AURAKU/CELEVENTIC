import { Suspense } from "react";
import { OrganizerBookingsClient } from "./organizer-bookings-client";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { resolveTranslation } from "@/lib/i18n/translate";

export default async function OrganizerBookingsPage() {
  const { locale, messages } = await getSafeServerI18nState();
  const loading = resolveTranslation("dashboard.book_loading", locale, messages[locale]);
  return (
    <Suspense fallback={<p className="text-slate-500 py-8">{loading}</p>}>
      <OrganizerBookingsClient />
    </Suspense>
  );
}
