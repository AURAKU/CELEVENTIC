import type { Metadata } from "next";
import Image from "next/image";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { translationService } from "@/services/i18n/translation.service";
import { localizedCorporate, toPublicCorporateIdentity } from "@/lib/corporate-identity/public";
import { formatContactPageContent, getPublicContactSettings } from "@/lib/contact/public-contact";
import { CorporatePageShell } from "@/components/corporate/corporate-page-shell";
import { LegalContentRenderer } from "@/components/legal/legal-content-renderer";
import { JsonLd, webPageJsonLd } from "@/lib/seo/json-ld";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getSafeServerI18nState();
  const title = await translationService.tAsync(locale, "corporate", "press_meta_title");
  const description = await translationService.tAsync(locale, "corporate", "press_meta_desc");
  return buildPublicPageMetadata({
    title,
    description,
    canonicalPath: "/legal/press",
  });
}

export default async function PressMediaKitPage() {
  const { locale } = await getSafeServerI18nState();
  const identity = toPublicCorporateIdentity();
  const contact = await getPublicContactSettings();
  const t = async (key: string) => translationService.tAsync(locale, "corporate", key);

  const mediaEmail = identity.pressKit.mediaContactEmail ?? contact.email;

  return (
    <>
      <JsonLd
        data={webPageJsonLd({
          name: await t("press_meta_title"),
          description: await t("press_meta_desc"),
          path: "/legal/press",
        })}
      />
      <CorporatePageShell
        backLabel={await translationService.tAsync(locale, "legal", "back_home")}
        eyebrow={await t("press_eyebrow")}
        title={await t("press_page_title")}
        description={await t("press_page_lede")}
      >
        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900">{await t("press_short_desc_title")}</h2>
          <p className="text-slate-700">{localizedCorporate(identity.pressKit.shortDescription, locale)}</p>
          <div className="prose prose-slate max-w-none">
            <LegalContentRenderer content={localizedCorporate(identity.pressKit.longDescription, locale)} />
          </div>
        </section>

        <section className="mt-10">
          <h2 className="font-display text-lg font-semibold text-slate-900">{await t("press_logos_title")}</h2>
          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            {[
              { label: await t("press_logo_primary"), src: identity.pressKit.primaryLogoPath },
              { label: await t("press_logo_icon"), src: identity.pressKit.iconLogoPath },
            ].map((asset) => (
              <QuickGridItem key={asset.label} label={asset.label} src={asset.src} />
            ))}
          </div>
          <p className="mt-4 text-sm text-slate-600">
            {localizedCorporate(identity.pressKit.brandGuidelinesNote, locale)}
          </p>
        </section>

        {identity.founder ? (
          <section className="mt-10 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5">
            <h2 className="font-display text-lg font-semibold text-slate-900">{await t("press_founder_title")}</h2>
            <p className="mt-2 text-sm text-slate-700">
              {identity.founder.fullName} — {localizedCorporate(identity.founder.roleTitle, locale)}
            </p>
          </section>
        ) : null}

        <section className="mt-10">
          <h2 className="font-display text-lg font-semibold text-slate-900">{await t("press_contact_title")}</h2>
          <div className="mt-3 prose prose-slate max-w-none text-sm">
            <LegalContentRenderer content={formatContactPageContent(contact, locale)} />
          </div>
          {mediaEmail ? (
            <p className="mt-2 text-sm text-slate-600">
              {await t("press_media_email")}:{" "}
              <a href={`mailto:${mediaEmail}`} className="font-medium text-brand-700">
                {mediaEmail}
              </a>
            </p>
          ) : null}
        </section>
      </CorporatePageShell>
    </>
  );
}

function QuickGridItem({ label, src }: { label: string; src: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <div className="relative mt-3 flex h-24 items-center justify-center">
        <Image src={src} alt="" width={160} height={64} className="max-h-20 w-auto object-contain" />
      </div>
      <a href={src} download className="mt-3 inline-block text-xs font-semibold text-brand-700 hover:underline">
        Download
      </a>
    </div>
  );
}