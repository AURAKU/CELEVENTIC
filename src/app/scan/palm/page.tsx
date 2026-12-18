import Link from "next/link";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CelePalmCameraPreview } from "@/components/celepalm/celepalm-camera-preview";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { celepalmCopy } from "@/lib/celepalm/copy";

export const dynamic = "force-dynamic";

export default async function CelePalmGuestScanPage() {
  const enabled = isEcosystemFeatureEnabled("celepalmCameraPreview");
  const { locale } = await getSafeServerI18nState();

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-6 text-white">
      <div className="mx-auto max-w-lg space-y-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
          {celepalmCopy("researchKicker", locale)}
        </p>
        <h1 className="text-2xl font-bold">{celepalmCopy("researchTitle", locale)}</h1>
        <p className="text-sm text-white/70">{celepalmCopy("researchLead", locale)}</p>
        {!enabled ? (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-950/40 p-4 text-sm text-amber-100">
            <p className="font-semibold">{celepalmCopy("researchFlagOff", locale)}</p>
            <p className="mt-1 text-xs">{celepalmCopy("researchFlagHint", locale)}</p>
            <Link href="/palm" className="mt-3 inline-block font-semibold text-teal-300">
              {celepalmCopy("guestScanner", locale)}
            </Link>
            <Link href="/dashboard/scan" className="mt-3 block font-semibold text-teal-300">
              {celepalmCopy("researchQrScan", locale)}
            </Link>
          </div>
        ) : (
          <CelePalmCameraPreview recognizePath="/api/v2/celepalm/discover" />
        )}
        <div className="flex flex-col gap-2 text-sm">
          <Link href="/dashboard/scan" className="font-semibold text-teal-300">
            {celepalmCopy("researchUniversal", locale)}
          </Link>
          <Link href="/" className="text-white/60">
            {celepalmCopy("researchHome", locale)}
          </Link>
        </div>
      </div>
    </div>
  );
}
