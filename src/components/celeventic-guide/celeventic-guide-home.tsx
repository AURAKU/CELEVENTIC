import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { GuideHomeClient } from "@/components/celeventic-guide/guide-home-client";
import { GuideHomeHero } from "@/components/celeventic-guide/guide-home-hero";
import { GuideSupportFooter } from "@/components/celeventic-guide/guide-support-footer";
import { JourneyWalkthroughTeaser } from "@/components/celeventic-guide/journey-walkthrough-teaser";
import { StartHereJourneys } from "@/components/celeventic-guide/start-here-journeys";
import { GuideFaqAccordion } from "@/components/celeventic-guide/guide-faq-accordion";
import { GuideAssistantChat } from "@/components/celeventic-guide/guide-assistant-chat";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import {
  countUnseededPublicCatalogGuides,
  listPublicGuideCategories,
  listPublicGuides,
  seedCeleventicGuides,
} from "@/services/celeventic-guide/guide.service";
import { CELEVENTIC_GUIDE_CATALOG } from "@/lib/celeventic-guide/catalog";
import { PUBLIC_GRID_LIMIT, paginatedResult } from "@/lib/pagination";
import { roleFromUserRole } from "@/lib/celeventic-guide/visibility";
import { GUIDE_CATEGORY_LABELS, PUBLIC_GUIDE_ROLES } from "@/lib/celeventic-guide/types";
import type { GuideCategory, GuideRole } from "@/lib/celeventic-guide/types";

/**
 * Shared Celeventic Guide / FAQ hub UI.
 * Used by `/guide` and `/legal/faq` so both routes host the full browsing experience.
 */
export async function CeleventicGuideHome({
  showClassicFaq = true,
  page,
  q,
  role,
  category,
}: {
  showClassicFaq?: boolean;
  page?: string | number | null;
  q?: string | null;
  role?: string | null;
  category?: string | null;
}) {
  const requested = typeof page === "string" ? Number(page) : (page ?? 1);
  const publishedCatalog = CELEVENTIC_GUIDE_CATALOG.filter(
    (g) => (g.status ?? "PUBLISHED") === "PUBLISHED" && !g.adminOnly
  ).length;
  const unseeded = await countUnseededPublicCatalogGuides().catch((error) => {
    console.warn("[celeventic-guide] catalog seed check unavailable", error);
    return publishedCatalog;
  });
  if (unseeded > 0) {
    await seedCeleventicGuides().catch((error) => {
      console.warn("[celeventic-guide] seed skipped", error);
    });
  }

  let preferredRole = null as ReturnType<typeof roleFromUserRole>;
  let viewerRole: string | undefined;
  try {
    const session = await getServerSession(authOptions);
    viewerRole = session?.user?.role as string | undefined;
    preferredRole = roleFromUserRole(viewerRole);
  } catch (error) {
    console.warn("[celeventic-guide] session unavailable", error);
  }
  const sessionRole = preferredRole && preferredRole !== "ADMIN" ? preferredRole : null;
  const rawRole = role?.trim().toUpperCase() ?? "";
  const requestedRole = (PUBLIC_GUIDE_ROLES as readonly string[]).includes(rawRole)
    ? (rawRole as GuideRole)
    : null;
  const directoryRole = requestedRole ?? sessionRole;
  const rawCategory = category?.trim().toUpperCase().replace(/\s+/g, "_") ?? "";
  const requestedCategory = rawCategory in GUIDE_CATEGORY_LABELS ? (rawCategory as GuideCategory) : null;
  const requestedQuery = q?.trim() ? q.trim() : null;
  const { locale } = await getSafeServerI18nState();
  const loaded = await listPublicGuides({
    viewerRole,
    role: directoryRole,
    category: requestedCategory,
    q: requestedQuery,
    locale,
    page: requested,
  }).catch((error) => {
    console.warn("[celeventic-guide] listPublicGuides unavailable", error);
    return null;
  });
  const directory = loaded ?? paginatedResult([], 0, 1, PUBLIC_GRID_LIMIT);
  const categories = await listPublicGuideCategories().catch((error) => {
    console.warn("[celeventic-guide] categories unavailable", error);
    return [] as GuideCategory[];
  });

  return (
    <div className="relative min-h-app-viewport">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(11,138,131,0.12),transparent_55%),linear-gradient(180deg,#faf8f4_0%,#f3f7f6_40%,#ffffff_100%)]" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
        <GuideHomeHero />

        <JourneyWalkthroughTeaser />

        <StartHereJourneys preferredRole={preferredRole} />

        <GuideHomeClient
          initialGuides={directory.items.map((g) => ({
            ...g,
            role: g.role as GuideRole,
            category: g.category as GuideCategory,
          }))}
          initialPage={directory.page}
          initialPages={directory.pages}
          initialTotal={directory.total}
          initialQuery={requestedQuery ?? ""}
          initialRole={(directoryRole as GuideRole | null) ?? "ALL"}
          initialCategory={(requestedCategory as GuideCategory | null) ?? "ALL"}
          categories={categories}
          preferredRole={preferredRole}
        />

        {showClassicFaq && <GuideFaqAccordion />}

        <GuideSupportFooter />
      </div>

      <GuideAssistantChat />
    </div>
  );
}
