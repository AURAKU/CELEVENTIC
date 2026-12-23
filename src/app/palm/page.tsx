import type { Metadata } from "next";
import { PalmRecognizeClient } from "@/components/celepalm/palm-recognize-client";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { celepalmCopy } from "@/lib/celepalm/copy";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "CelePalm scan · Celeventic",
  description: "Guest palm scan opens a host’s public CeleYou page when recognition is live.",
  robots: { index: false, follow: false },
};

/**
 * Guest CelePalm scanner surface — parallel to Smart QR (/c/{token}) and NFC tap.
 * Matching is gated until a real matcher is configured.
 */
export default async function PalmGuestScanPage() {
  const { locale } = await getSafeServerI18nState();
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center gap-6 px-4 py-10">
      <div className="space-y-2 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0F766E]">CelePalm</p>
        <h1 className="text-2xl font-bold text-slate-950 dark:text-white">{celepalmCopy("scanTitle", locale)}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{celepalmCopy("scanLead", locale)}</p>
      </div>
      <PalmRecognizeClient />
    </main>
  );
}
