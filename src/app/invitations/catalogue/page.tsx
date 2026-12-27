import { Suspense } from "react";
import { HeaderShell } from "@/components/layout/header-shell";
import { Footer } from "@/components/layout/footer";
import { CatalogueClient, CataloguePageHeading } from "./catalogue-client";
import { getSession, isAdminRole } from "@/lib/auth";
import {
  loadCatalogVisibilityOverlay,
  getVisibleBrowseCatalogTemplates,
} from "@/lib/invitation-mvp/catalog-visibility";
import { isCatalogTemplatePubliclyListed } from "@/lib/invitation-mvp/catalogue";
import { listCataloguePage } from "@/lib/invitation-mvp/catalogue-query";

export default async function CataloguePage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    eventType?: string;
    category?: string;
    style?: string;
    mood?: string;
    tier?: string;
    parallax?: string;
    q?: string;
  }>;
}) {
  const params = await searchParams;
  const session = await getSession();
  const isAdmin = isAdminRole(session?.user?.role);
  const overlay = await loadCatalogVisibilityOverlay();
  const templates = getVisibleBrowseCatalogTemplates(overlay, { includeHidden: isAdmin });
  const requested = Math.max(1, Number(params.page ?? 1) || 1);
  const listed = listCataloguePage(templates, {
    eventType: params.eventType,
    category: params.category,
    style: params.style,
    mood: params.mood,
    tier: params.tier,
    parallax: params.parallax,
    search: params.q,
    page: requested,
  });
  const hiddenSlugs = listed.items
    .filter((template) => !isCatalogTemplatePubliclyListed(template, overlay))
    .map((template) => template.slug);

  return (
    <>
      <HeaderShell />
      <main className="min-h-app-viewport bg-[#FAF8F4] py-12">
        <div className="mx-auto max-w-7xl px-4">
          <CataloguePageHeading />
          <Suspense>
            <CatalogueClient
              items={listed.items}
              page={listed.page}
              pages={listed.pages}
              total={listed.total}
              limit={listed.limit}
              catalogueEmpty={templates.length === 0}
              isAdmin={isAdmin}
              hiddenSlugs={hiddenSlugs}
            />
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}
