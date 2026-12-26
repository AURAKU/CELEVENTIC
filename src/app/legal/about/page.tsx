import type { Metadata } from "next";
import Link from "next/link";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { translationService } from "@/services/i18n/translation.service";
import {
  getPublicLeadershipBySlug,
  localizedCorporate,
  toPublicCorporateIdentity,
} from "@/lib/corporate-identity/public";
import { CorporatePageShell } from "@/components/corporate/corporate-page-shell";
import { CorporateMarkdownSections } from "@/components/corporate/corporate-markdown-sections";
import { JsonLd, organizationJsonLdFromCorporate, webPageJsonLd } from "@/lib/seo/json-ld";
import { SEO_ORG_DESCRIPTION } from "@/lib/seo/constants";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getSafeServerI18nState();
  const title = await translationService.tAsync(locale, "corporate", "about_meta_title");
  const description = await translationService.tAsync(locale, "corporate", "about_meta_desc");
  return buildPublicPageMetadata({
    title,
    description,
    canonicalPath: "/legal/about",
  });
}

export default async function CorporateAboutPage() {
  const { locale } = await getSafeServerI18nState();
  const identity = toPublicCorporateIdentity();
  const t = async (key: string) => translationService.tAsync(locale, "corporate", key);

  const sections = [
    { title: await t("mission_title"), body: localizedCorporate(identity.celeventic.mission, locale) },
    { title: await t("vision_title"), body: localizedCorporate(identity.celeventic.vision, locale) },
    {
      title: await t("services_title"),
      body: localizedCorporate(identity.celeventic.servicesOverview, locale),
    },
    {
      title: await t("background_title"),
      body: localizedCorporate(identity.celeventic.corporateBackground, locale),
    },
  ];

  const founder = identity.founder ?? getPublicLeadershipBySlug("owuraku-afari");
  const parentNote =
    identity.confirmation.legalRelationshipConfirmed
      ? await t("parent_confirmed_note").replace(
          "{parent}",
          identity.parentCompany.proposedLegalName
        )
      : await t("parent_unconfirmed_note");

  return (
    <>
      <JsonLd
        data={[
          organizationJsonLdFromCorporate(identity),
          webPageJsonLd({
            name: await t("about_meta_title"),
            description: SEO_ORG_DESCRIPTION,
            path: "/legal/about",
          }),
        ]}
      />
      <CorporatePageShell
        backLabel={await translationService.tAsync(locale, "legal", "back_home")}
        eyebrow={await t("about_eyebrow")}
        title={await t("about_page_title")}
        description={await t("about_page_lede")}
      >
        <p className="mb-8 rounded-xl border border-amber-200/80 bg-amber-50/80 px-4 py-3 text-sm text-amber-950">
          {parentNote}
        </p>
        <CorporateMarkdownSections sections={sections} />
        {founder ? (
          <div className="mt-12 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900">{await t("founder_teaser_title")}</h2>
            <p className="mt-2 text-sm text-slate-600">
              {localizedCorporate(founder.roleTitle, locale)}
            </p>
            <Link
              href={`/legal/leadership/${founder.slug}`}
              className="mt-4 inline-flex text-sm font-semibold text-brand-700 hover:text-brand-800"
            >
              {await t("founder_teaser_cta")} →
            </Link>
          </div>
        ) : null}
      </CorporatePageShell>
    </>
  );
}