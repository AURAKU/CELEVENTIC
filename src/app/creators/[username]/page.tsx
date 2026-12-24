import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { creatorServices } from "@/services/creators";
import { getAppUrlFromEnv } from "@/lib/app-url";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { resolveTranslation } from "@/lib/i18n/translate";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const storefront = await creatorServices.profiles.publicStorefront(username);
  if (!storefront) return { title: "Celeventic Creators", robots: { index: false } };
  const url = `${getAppUrlFromEnv().replace(/\/$/, "")}/creators/${storefront.username}`;
  return {
    title: `${storefront.displayName} · Celeventic Creators`,
    description: storefront.bio || "Published templates from a Celeventic creator.",
    alternates: { canonical: url },
    openGraph: {
      title: `${storefront.displayName} · Celeventic Creators`,
      description: storefront.bio || "Create. Inspire. Earn.",
      url,
    },
    robots: { index: true, follow: true },
  };
}

export default async function CreatorStorefrontPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const storefront = await creatorServices.profiles.publicStorefront(username);
  if (!storefront) notFound();
  const i18n = await getSafeServerI18nState();
  const t = (key: string) => resolveTranslation(key, i18n.locale, i18n.messages[i18n.locale]);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    name: storefront.displayName,
    url: `/creators/${storefront.username}`,
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">{t("creators.nav")}</p>
        <h1 className="text-3xl font-display font-bold">{storefront.displayName}</h1>
        <p className="text-slate-500">@{storefront.username}</p>
        {storefront.bio ? <p className="max-w-2xl">{storefront.bio}</p> : null}
      </header>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {storefront.templates.map((item) => (
          <Link
            key={item.id}
            href={`/dashboard/design-studio/marketplace`}
            className="rounded-2xl border border-slate-200 p-4 hover:shadow-md"
          >
            <p className="font-semibold">{item.name}</p>
            <p className="text-xs text-slate-500">{item.category} · {item.licenseType}</p>
            {item.originOfficial ? <p className="text-xs mt-2">{t("creators.official")}</p> : null}
          </Link>
        ))}
      </div>
    </div>
  );
}
