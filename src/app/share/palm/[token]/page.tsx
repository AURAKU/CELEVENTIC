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
    <main className="mx-auto flex min-h-[100dvh] max-w-lg flex-col justify-center gap-6 bg-[#061614] px-4 py-10 text-[#E7F6F4]">
      <div className="space-y-2 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7EE0D6]">CelePalm Share</p>
        <h1 className="font-[family-name:var(--font-card-display)] text-3xl font-semibold tracking-tight">
          {celepalmCopy("shareGuestTitle", locale)}
        </h1>
        <p className="text-sm leading-relaxed text-white/70">{celepalmCopy("shareGuestLead", locale)}</p>
      </div>
      {!preview || preview.status !== "PENDING" ? (
        <div className="rounded-3xl border border-[#7EE0D6]/30 bg-white/5 p-5 text-sm text-white/90">
          <p>{celepalmCopy("shareSessionEnded", locale)}</p>
          <Link href="/palm" className="mt-3 inline-block font-semibold text-[#7EE0D6]">
            {celepalmCopy("guestScanner", locale)}
          </Link>
        </div>
      ) : (
        <CelePalmCameraPreview
          recognizePath="/api/v2/celepalm/share/verify"
          extraRecognizeBody={{ guestToken: token }}
        />
      )}
      <ul className="flex flex-wrap justify-center gap-2 text-xs">
        <li className="rounded-full border border-white/20 px-3 py-2 text-white/70">{celepalmCopy("rgbNotVein", locale)}</li>
        <li className="rounded-full border border-[#7EE0D6]/50 px-3 py-2 text-[#7EE0D6]">{celepalmCopy("qrHint", locale)}</li>
        <li className="rounded-full border border-[#7EE0D6]/50 px-3 py-2 text-[#7EE0D6]">{celepalmCopy("nfcHint", locale)}</li>
      </ul>
    </main>
  );
}
