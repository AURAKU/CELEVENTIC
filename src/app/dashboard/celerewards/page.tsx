import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CELEREWARDS_PRODUCT_NAME, celerewardsCopy } from "@/lib/ecosystem/celerewards";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";

export const dynamic = "force-dynamic";

/**
 * CeleRewards dashboard. Names the loyalty product and refuses to invent a balance.
 */
export default async function CeleRewardsPage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent("/dashboard/celerewards")}`);
  }

  const { locale } = await getSafeServerI18nState();
  const preview = isEcosystemFeatureEnabled("celeRewardsPreview");

  return (
    <div className="mx-auto max-w-3xl">
      <header className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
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
