import Link from "next/link";
import { HeaderShell } from "@/components/layout/header-shell";
import { Footer } from "@/components/layout/footer";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";
import { PRODUCT_PAGES } from "@/lib/seo/product-pages";
import { JsonLd, breadcrumbJsonLd, webPageJsonLd } from "@/lib/seo/json-ld";

const PRODUCTS_HUB_DESCRIPTION =
  "Honest overview of CeleYou, CeleMarket, CelePay, CeleMe, CelePocket, CeleFind, CelePalm, EventOS, Studio, and Memory Vault on Celeventic.";

export const metadata = buildPublicPageMetadata({
  title: "CELE Products — Celeventic Ecosystem",
  description: PRODUCTS_HUB_DESCRIPTION,
  canonicalPath: "/products",
});

export default function ProductsHubPage() {
  const pages = Object.values(PRODUCT_PAGES);
  return (
    <>
      <JsonLd
        data={[
          webPageJsonLd({
            name: "CELE Products",
            description: PRODUCTS_HUB_DESCRIPTION,
            path: "/products",
          }),
          breadcrumbJsonLd([{ name: "Products", path: "/products" }]),
        ]}
      />
      <HeaderShell />
      <main className="min-h-app-viewport bg-mesh pb-24">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
          <h1 className="font-display text-3xl font-bold text-slate-900 sm:text-4xl">CELE ecosystem products</h1>
          <p className="mt-4 text-slate-700 leading-relaxed">
            Each product has a distinct job. Planned or sandbox capabilities are labeled honestly — we do not present
            test checkout, Find My tracking, or payment-grade biometrics as live.
          </p>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {pages.map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/products/${p.slug}`}
                  className="block rounded-xl border bg-white p-5 shadow-sm transition hover:border-[#0B8A83]"
                >
                  <h2 className="font-semibold text-slate-900">{p.h1}</h2>
                  <p className="mt-2 text-sm text-slate-600 line-clamp-3">{p.lead}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </main>
      <Footer />
    </>
  );
}