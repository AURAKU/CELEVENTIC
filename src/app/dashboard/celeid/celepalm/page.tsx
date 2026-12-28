import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { celepalmCopy } from "@/lib/celepalm/copy";
import { CelePalmEnrollmentClient } from "./celepalm-enrollment-client";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export const dynamic = "force-dynamic";

export default async function CelePalmIdentitySettingsPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/celeid/celepalm");
  const { locale } = await getSafeServerI18nState();

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6 sm:max-w-xl">
      <AppFamilyNav family="identity" />
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
          {celepalmCopy("kicker", locale)}
        </p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">CelePalm</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{celepalmCopy("pageLead", locale)}</p>
        <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold">
          <Link href="/dashboard/business-card" className="text-[#0F766E]">
            {celepalmCopy("studioBack", locale)}
          </Link>
          <Link href="/palm" className="text-slate-500">
            {celepalmCopy("guestScanner", locale)}
          </Link>
        </div>
      </div>
      <CelePalmEnrollmentClient />
    </div>
  );
}
