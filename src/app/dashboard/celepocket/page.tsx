import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CelePocketProductMark } from "@/components/celepocket/celepocket-product-mark";
import { celepocketCopy } from "@/lib/ecosystem/celepocket-identity";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { CelePocketOnboardingClient } from "./celepocket-onboarding-client";

export const dynamic = "force-dynamic";

/**
 * CelePocket local memory, tasks, calendar, and confirmed local commands
 * for the signed-in account. Live voice, remote models, and unconfirmed
 * actions stay off.
 */
export default async function CelePocketPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/celepocket");

  const preview = isEcosystemFeatureEnabled("celeaiPreview");
  const { locale } = await getSafeServerI18nState();

  return (
    <div className="space-y-4">
      {preview ? null : (
        <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          <CelePocketProductMark detail={celepocketCopy("localReady", locale)} />
        </div>
      )}
      <CelePocketOnboardingClient />
    </div>
  );
}
