import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CELEREWARDS_PRODUCT_NAME, celerewardsCopy } from "@/lib/ecosystem/celerewards";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export const dynamic = "force-dynamic";

/**
 * CeleRewards dashboard. Points open at zero and are not CelePay wallet funds.
 */
export default async function CeleRewardsPage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent("/dashboard/celerewards")}`);
  }

  const { locale } = await getSafeServerI18nState();
  const preview = isEcosystemFeatureEnabled("celeRewardsPreview");

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <AppFamilyNav family="memories" />
      <header className="cele-card p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#9A3412]">Loyalty</p>
        <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{CELEREWARDS_PRODUCT_NAME}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celerewardsCopy("intro", locale)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celerewardsCopy(preview ? "previewOn" : "previewOff", locale)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celerewardsCopy("gated", locale)}
        </p>
      </header>
    </div>
  );
}
