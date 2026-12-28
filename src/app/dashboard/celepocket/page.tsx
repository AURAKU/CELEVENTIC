import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CelePocketProductMark } from "@/components/celepocket/celepocket-product-mark";
import { celepocketCopy } from "@/lib/ecosystem/celepocket-identity";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { CelePocketAutonomyCentre } from "@/components/celepocket/celepocket-autonomy-centre";
import { CelePocketOnboardingClient } from "./celepocket-onboarding-client";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export const dynamic = "force-dynamic";

/**
 * CelePocket local memory, tasks, calendar, confirmed local commands,
 * personal preferences, and an Autonomy Centre that cannot complete an
 * external action. Live voice, remote models, and providers stay off.
 * Life, work, and business use does not require an event.
 */
export default async function CelePocketPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/celepocket");

  const preview = isEcosystemFeatureEnabled("celeaiPreview");
  const { locale } = await getSafeServerI18nState();

  return (
    <div className="space-y-4">
      <AppFamilyNav family="intelligence" />
      {preview ? null : (
        <div className="cele-card mx-auto max-w-3xl p-5">
          <CelePocketProductMark detail={celepocketCopy("localReady", locale)} />
        </div>
      )}
      <CelePocketAutonomyCentre />
      <CelePocketOnboardingClient />
    </div>
  );
}
