import Link from "next/link";
import { HeaderShell } from "@/components/layout/header-shell";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import type { ProductPageDef } from "@/lib/seo/product-pages";
import { JsonLd, breadcrumbJsonLd, softwareApplicationJsonLd, webPageJsonLd } from "@/lib/seo/json-ld";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";

type Props = { page: ProductPageDef };

export async function ProductLandingPage({ page }: Props) {
  const { locale } = await getSafeServerI18nState();
  const fr = locale === "fr";
  const h1 = fr ? page.h1Fr : page.h1;
  const lead = fr ? page.leadFr : page.lead;
  const capabilities = fr ? page.capabilitiesFr : page.capabilities;

  const jsonLd = [
    webPageJsonLd({ name: page.title, description: page.description, path: page.canonicalPath }),
    breadcrumbJsonLd([
      { name: "Products", path: "/products" },
      { name: h1, path: page.canonicalPath },
    ]),
    softwareApplicationJsonLd({
      name: h1,
      description: page.description,
      path: page.canonicalPath,
    }),
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <HeaderShell />
      <main className="min-h-app-viewport bg-mesh pb-24">
        <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#0B8A83]">
            {fr ? "Produits CELE" : "CELE ecosystem"}
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{h1}</h1>
          <p className="mt-4 text-lg leading-relaxed text-slate-700">{lead}</p>
          {page.honestNote ? (
            <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              {page.honestNote}
            </p>
          ) : null}
          <ul className="mt-8 space-y-3 text-slate-700">
            {capabilities.map((item) => (
              <li key={item} className="flex gap-2 text-sm leading-relaxed sm:text-base">
                <span className="text-[#0B8A83]" aria-hidden>
                  •
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href={page.ctaHref}>{page.ctaLabel}</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/guide">{fr ? "Guide Celeventic" : "Celeventic Guide"}</Link>
            </Button>
          </div>
          {page.faq.length > 0 ? (
            <section className="mt-14 border-t pt-10" aria-labelledby="product-faq">
              <h2 id="product-faq" className="font-display text-xl font-semibold text-slate-900">
                {fr ? "Questions fréquentes" : "FAQ"}
              </h2>
              <dl className="mt-6 space-y-6">
                {page.faq.map((item) => (
                  <div key={item.q}>
                    <dt className="font-medium text-slate-900">{item.q}</dt>
                    <dd className="mt-1 text-sm leading-relaxed text-slate-600">{item.a}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
          <nav className="mt-12 text-sm text-slate-600" aria-label="Related">
            <Link href="/products" className="text-[#0B8A83] hover:underline">
              ← {fr ? "Tous les produits" : "All products"}
            </Link>
            {" · "}
            <Link href="/invitations" className="hover:underline">
              {fr ? "Invitations" : "Invitations"}
            </Link>
            {" · "}
            <Link href="/discover" className="hover:underline">
              {fr ? "Découvrir" : "Discover"}
            </Link>
          </nav>
        </article>
      </main>
      <Footer />
    </>
  );
}