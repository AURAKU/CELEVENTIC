import Link from "next/link";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CelePalmCameraPreview } from "@/components/celepalm/celepalm-camera-preview";

export const dynamic = "force-dynamic";

export default function CelePalmGuestScanPage() {
  const enabled = isEcosystemFeatureEnabled("celepalmCameraPreview");

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-6 text-white">
      <div className="mx-auto max-w-lg space-y-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
          CelePalm · research preview
        </p>
        <h1 className="text-2xl font-bold">Palm share scanner</h1>
        <p className="text-sm text-white/70">
          Guided camera only. Biometric matching and identity disclosure are not enabled.
          Prefer QR, NFC, or a profile link for sharing today.
        </p>
        {!enabled ? (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-950/40 p-4 text-sm text-amber-100">
            <p className="font-semibold">Feature flag off</p>
            <p className="mt-1 text-xs">
              Set <code>NEXT_PUBLIC_CELEPALM_CAMERA_PREVIEW=true</code> in a non-production env to
              preview the camera UX. Production remains disabled by default.
            </p>
            <Link href="/dashboard/scan" className="mt-3 inline-block font-semibold text-teal-300">
              Open universal scanner (QR)
            </Link>
          </div>
        ) : (
          <CelePalmCameraPreview />
        )}
        <div className="flex flex-col gap-2 text-sm">
          <Link href="/dashboard/scan" className="font-semibold text-teal-300">
            ← Universal Scan
          </Link>
          <Link href="/" className="text-white/60">
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
