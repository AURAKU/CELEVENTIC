import { Suspense } from "react";
import { MessagesClient } from "./messages-client";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { resolveTranslation } from "@/lib/i18n/translate";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export default async function MessagesPage() {
  const { locale, messages } = await getSafeServerI18nState();
  const loading = resolveTranslation("dashboard.msg_loading", locale, messages[locale]);
  return (
    <div className="space-y-4">
      <AppFamilyNav family="intelligence" />
      <Suspense fallback={<p className="text-slate-500 py-12 text-center">{loading}</p>}>
        <MessagesClient />
      </Suspense>
    </div>
  );
}
