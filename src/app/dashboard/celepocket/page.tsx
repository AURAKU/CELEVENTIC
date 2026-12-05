import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CelePocketOnboardingClient } from "./celepocket-onboarding-client";

export const dynamic = "force-dynamic";

/**
 * CelePocket CP-1–3 — identity, memory/privacy, and personal tasks (preview-gated).
 * No autonomous tool execution. Preview flag required.
 */
export default async function CelePocketPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/celepocket");

  if (!isEcosystemFeatureEnabled("celeaiPreview")) {
    return (
      <div className="mx-auto max-w-lg space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">CelePocket</p>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Not enabled yet</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          CelePocket is a gated personal intelligence product. It is not a Coming Soon placeholder —
          enable the preview flag in a staging environment to configure your assistant identity,
          voice, language, personality and privacy controls. No fabricated assistant activity is
          shown while the flag is off.
        </p>
      </div>
    );
  }

  return <CelePocketOnboardingClient />;
}
