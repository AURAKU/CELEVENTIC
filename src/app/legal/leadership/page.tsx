import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { translationService } from "@/services/i18n/translation.service";
import { localizedCorporate, toPublicCorporateIdentity } from "@/lib/corporate-identity/public";
import { CorporatePageShell } from "@/components/corporate/corporate-page-shell";
import { JsonLd, webPageJsonLd } from "@/lib/seo/json-ld";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getSafeServerI18nState();
  const title = await translationService.tAsync(locale, "corporate", "leadership_meta_title");
  const description = await translationService.tAsync(locale, "corporate", "leadership_meta_desc");
  return buildPublicPageMetadata({
    title,
    description,
    canonicalPath: "/legal/leadership",
  });
}

export default async function LeadershipIndexPage() {
  const { locale } = await getSafeServerI18nState();
  const identity = toPublicCorporateIdentity();
  const t = async (key: string) => translationService.tAsync(locale, "corporate", key);

  return (
    <>
      <JsonLd
        data={webPageJsonLd({
          name: await t("leadership_meta_title"),
          description: await t("leadership_meta_desc"),
          path: "/legal/leadership",
        })}
      />
      <CorporatePageShell
        backLabel={await translationService.tAsync(locale, "legal", "back_home")}
        eyebrow={await t("leadership_eyebrow")}
        title={await t("leadership_page_title")}
        description={await t("leadership_page_lede")}
      >
        <ul className="grid gap-6 sm:grid-cols-2">
          {identity.leadership.map((profile) => (
            <li
              key={profile.id}
              className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
            >
              <div className="flex gap-4">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                  {profile.portraitMediaUrl ? (
                    <Image
                      src={profile.portraitMediaUrl}
                      alt=""
                      fill
                      className="object-cover"
                      sizes="80px"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center text-lg font-semibold text-slate-400"
                      aria-hidden
                    >
                      {profile.fullName.slice(0, 1)}
                    </div>
                  )}
                </div>
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">{profile.fullName}</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {localizedCorporate(profile.roleTitle, locale)}
                  </p>
                </div>
              </div>
              <Link
                href={`/legal/leadership/${profile.slug}`}
                className="mt-4 text-sm font-semibold text-brand-700 hover:text-brand-800"
              >
                {await t("profile_read_more")} →
              </Link>
            </li>
          ))}
        </ul>
        {!identity.confirmation.founderAppointmentsConfirmed ? (
          <p className="mt-8 text-sm text-slate-500">{await t("appointments_unconfirmed_note")}</p>
        ) : null}
      </CorporatePageShell>
    </>
  );
}