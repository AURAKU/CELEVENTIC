import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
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
import { LegalContentRenderer } from "@/components/legal/legal-content-renderer";
import { JsonLd, personJsonLd, profilePageJsonLd } from "@/lib/seo/json-ld";

export async function generateStaticParams() {
  const identity = toPublicCorporateIdentity();
  return identity.leadership.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const profile = getPublicLeadershipBySlug(slug);
  if (!profile) return { title: "Not found" };
  const { locale } = await getSafeServerI18nState();
  const role = localizedCorporate(profile.roleTitle, locale);
  const title = `${profile.fullName} · ${role.split("(")[0].trim()}`;
  const description = localizedCorporate(profile.biography, locale).slice(0, 160);
  return buildPublicPageMetadata({
    title,
    description,
    canonicalPath: `/legal/leadership/${slug}`,
    ogImagePath: profile.portraitMediaUrl ?? undefined,
  });
}

export default async function LeadershipProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const profile = getPublicLeadershipBySlug(slug);
  if (!profile) notFound();

  const { locale } = await getSafeServerI18nState();
  const identity = toPublicCorporateIdentity();
  const t = async (key: string) => translationService.tAsync(locale, "corporate", key);
  const bio = localizedCorporate(profile.biography, locale);
  const role = localizedCorporate(profile.roleTitle, locale);
  const path = `/legal/leadership/${slug}`;

  const person = personJsonLd({
    identity,
    profile: {
      fullName: profile.fullName,
      biographyEn: profile.biography.en,
      portraitUrl: profile.portraitMediaUrl,
      professionalLinks: profile.professionalLinks,
      profilePath: path,
      roleTitleEn: profile.roleTitle.en,
    },
  });

  const profilePage = profilePageJsonLd({
    name: `${profile.fullName} · Celeventic`,
    description: bio.slice(0, 300),
    path,
    mainEntity: person,
  });

  return (
    <>
      <JsonLd data={[profilePage, person]} />
      <CorporatePageShell
        backHref="/legal/leadership"
        backLabel={await t("back_to_leadership")}
        eyebrow={await t("leadership_eyebrow")}
        title={profile.fullName}
        description={role}
      >
        <div className="flex flex-col gap-8 sm:flex-row">
          <div className="relative mx-auto aspect-[3/4] w-full max-w-xs overflow-hidden rounded-2xl bg-slate-100 sm:mx-0">
            {profile.portraitMediaUrl ? (
              <Image
                src={profile.portraitMediaUrl}
                alt={profile.fullName}
                fill
                className="object-cover"
                sizes="(max-width: 640px) 100vw, 320px"
                priority
              />
            ) : (
              <div className="flex h-full min-h-[280px] items-center justify-center text-slate-400">
                {await t("portrait_pending")}
              </div>
            )}
          </div>
          <div className="flex-1 prose prose-slate max-w-none">
            <LegalContentRenderer content={bio} />
          </div>
        </div>
        {profile.professionalLinks.length > 0 ? (
          <div className="mt-10">
            <h2 className="font-display text-lg font-semibold text-slate-900">{await t("verified_links_title")}</h2>
            <ul className="mt-3 space-y-2">
              {profile.professionalLinks.map((link) => (
                <li key={link.id}>
                  <Link
                    href={link.url}
                    rel="noopener noreferrer"
                    target="_blank"
                    className="text-sm font-medium text-brand-700 hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {!identity.confirmation.founderAppointmentsConfirmed ? (
          <p className="mt-8 text-sm text-slate-500">{await t("appointments_unconfirmed_note")}</p>
        ) : null}
      </CorporatePageShell>
    </>
  );
}