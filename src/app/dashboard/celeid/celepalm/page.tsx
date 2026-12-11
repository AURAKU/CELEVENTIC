import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CelePalmEnrollmentClient } from "./celepalm-enrollment-client";

export const dynamic = "force-dynamic";

export default async function CelePalmIdentitySettingsPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/celeid/celepalm");

  const uiEnabled = isEcosystemFeatureEnabled("celepalmEnrollmentUi");

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
          CeleID · CelePalm
        </p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">CelePalm Identity</h1>
        <p className="text-sm text-slate-600">
          Consent contracts and enrollment controls. Real biometric templates are not stored in this
          phase.
        </p>
        <Link href="/dashboard" className="text-xs font-semibold text-teal-700">
          ← You / dashboard
        </Link>
      </div>
      {!uiEnabled ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          Enrollment UI flag is off (
          <code>NEXT_PUBLIC_CELEPALM_ENROLLMENT_UI</code>). Enable only in isolated lab environments.
        </div>
      ) : (
        <CelePalmEnrollmentClient />
      )}
    </div>
  );
}
