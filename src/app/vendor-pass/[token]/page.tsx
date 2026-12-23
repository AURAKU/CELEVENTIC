import type { Metadata } from "next";
import { getVendorTeamPassByPublicToken } from "@/services/vendor-pass/vendor-team-pass.service";
import { VendorPassCard } from "@/components/vendor-pass/vendor-pass-card";
import { VendorPassPublicActions } from "@/components/vendor-pass/vendor-pass-public-actions";
import { VendorPassUnavailable } from "@/components/vendor-pass/vendor-pass-recovery";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { resolveTranslation } from "@/lib/i18n/translate";
import { localizeVendorStatus } from "@/lib/guest-search/guest-ops-i18n";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  if (!token?.trim()) {
    return { title: "Vendor Pass", robots: { index: false } };
  }
  const result = await getVendorTeamPassByPublicToken(token);
  if (!result || result.invalid) {
    return { title: "Vendor Pass", robots: { index: false } };
  }
  return {
    title: `${result.pass.title} · Vendor Pass`,
    robots: { index: false, follow: false },
  };
}

export default async function VendorPassPublicPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token: rawToken } = await params;
  const token = rawToken?.trim() ?? "";
  const { locale, messages } = await getSafeServerI18nState();
  const t = (key: string, params?: Record<string, string | number>) =>
    resolveTranslation(key, locale, messages[locale], params);

  if (!token) {
    return (
      <VendorPassUnavailable
        titleKey="dashboard.vp_incomplete"
        detailKey="dashboard.vp_incomplete_detail"
      />
    );
  }

  const result = await getVendorTeamPassByPublicToken(token);
  if (!result) {
    return (
      <VendorPassUnavailable
        titleKey="dashboard.vp_not_found"
        detailKey="dashboard.vp_wrong_env"
      />
    );
  }

  if (result.invalid) {
    return (
      <VendorPassUnavailable
        title={result.title}
        detail={`${result.vendorName}${result.eventTitle ? ` · ${result.eventTitle}` : ""}`}
        statusLabel={t("dashboard.vp_unusable", { status: localizeVendorStatus(result.status, t) })}
      />
    );
  }

  return (
    <main className="mx-auto max-w-lg bg-ivory px-4 py-8 sm:py-12 print:max-w-none print:bg-white print:px-0 print:py-0">
      <VendorPassPublicActions
        title={result.pass.title}
        vendorName={result.pass.vendorName}
        eventTitle={result.pass.eventTitle}
        admissionCode={result.pass.admissionCode}
        publicToken={result.pass.publicToken}
      />
      <VendorPassCard
        title={result.pass.title}
        vendorName={result.pass.vendorName}
        eventTitle={result.pass.eventTitle}
        passMode={result.pass.passMode}
        passType={result.pass.passType}
        categoryLabel={result.pass.categoryLabel}
        teamCapacity={result.pass.teamCapacity}
        admittedCount={result.pass.admittedCount}
        admissionCode={result.pass.admissionCode}
        accessZones={result.pass.accessZones}
        validUntil={result.pass.validUntil}
        contactName={result.pass.contactName}
        publicToken={result.pass.publicToken}
        status={result.pass.status}
      />
    </main>
  );
}
