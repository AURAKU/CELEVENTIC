import type { Metadata } from "next";
import Link from "next/link";
import { CelePalmCameraPreview } from "@/components/celepalm/celepalm-camera-preview";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { celepalmCopy } from "@/lib/celepalm/copy";
import { guestSharePreview } from "@/lib/celepalm/share-session";
import { getCelePalmShareSessionStore } from "@/lib/celepalm/share-session-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "CelePalm Share · Celeventic",
  description: "Guest palm scan for an owner-authorized CeleYou sharing session.",
  robots: { index: false, follow: false },
};

export default async function CelePalmShareGuestPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const { locale } = await getSafeServerI18nState();
  const preview = guestSharePreview(getCelePalmShareSessionStore(), token);

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center gap-6 px-4 py-10">
      <div className="space-y-2 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0F766E]">CelePalm Share</p>
        <h1 className="text-2xl font-bold text-slate-950 dark:text-white">
          {celepalmCopy("shareGuestTitle", locale)}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{celepalmCopy("shareGuestLead", locale)}</p>
      </div>
      {!preview || preview.status !== "PENDING" ? (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          <p>{celepalmCopy("shareSessionEnded", locale)}</p>
          <Link href="/palm" className="mt-3 inline-block font-semibold text-[#0F766E]">
            {celepalmCopy("guestScanner", locale)}
          </Link>
        </div>
      ) : (
        <CelePalmCameraPreview
          recognizePath="/api/v2/celepalm/share/verify"
          extraRecognizeBody={{ guestToken: token }}
        />
      )}
      <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
        <li>{celepalmCopy("rgbNotVein", locale)}</li>
        <li>{celepalmCopy("defaultCameraApps", locale)}</li>
        <li>{celepalmCopy("qrHint", locale)}</li>
        <li>{celepalmCopy("nfcHint", locale)}</li>
      </ul>
    </main>
  );
}
