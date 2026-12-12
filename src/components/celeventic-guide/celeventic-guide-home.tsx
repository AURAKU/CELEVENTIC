import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { GuideHomeClient } from "@/components/celeventic-guide/guide-home-client";
import { JourneyWalkthroughTeaser } from "@/components/celeventic-guide/journey-walkthrough-teaser";
import { StartHereJourneys } from "@/components/celeventic-guide/start-here-journeys";
import { GuideFaqAccordion } from "@/components/celeventic-guide/guide-faq-accordion";
import { GuideAssistantChat } from "@/components/celeventic-guide/guide-assistant-chat";
import { listPublicGuideCategories, listPublicGuides, seedCeleventicGuides } from "@/services/celeventic-guide/guide.service";
import { CELEVENTIC_GUIDE_CATALOG } from "@/lib/celeventic-guide/catalog";
import { PUBLIC_GRID_LIMIT, paginatedResult } from "@/lib/pagination";
import { roleFromUserRole } from "@/lib/celeventic-guide/visibility";
import {
  GUIDE_SUPPORT_CONTACT,
  guideSupportCallHref,
  guideSupportWhatsAppUrl,
} from "@/lib/celeventic-guide/support-contact";
import type { GuideCategory, GuideRole } from "@/lib/celeventic-guide/types";

/**
 * Shared Celeventic Guide / FAQ hub UI.
 * Used by `/guide` and `/legal/faq` so both routes host the full browsing experience.
 */
export async function CeleventicGuideHome({
  showClassicFaq = true,
  page,
}: {
  showClassicFaq?: boolean;
  page?: string | number | null;
}) {
  const requested = typeof page === "string" ? Number(page) : (page ?? 1);
  const publishedCatalog = CELEVENTIC_GUIDE_CATALOG.filter(
    (g) => (g.status ?? "PUBLISHED") === "PUBLISHED" && !g.adminOnly
  ).length;
  const coverage = await listPublicGuides().catch((error) => {
    console.warn("[celeventic-guide] listPublicGuides unavailable", error);
    return null;
  });
  if (!coverage || coverage.total < publishedCatalog) {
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
  const initialRole = preferredRole && preferredRole !== "ADMIN" ? preferredRole : null;
  const loaded = await listPublicGuides({
    viewerRole,
    role: initialRole,
    page: requested,
  }).catch((error) => {
    console.warn("[celeventic-guide] listPublicGuides unavailable", error);
    return coverage;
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
        <header className="max-w-3xl space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-brand-700">
            Help & Guides · Learn Celeventic
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-slate-900 tracking-tight">
            CELEVENTIC GUIDE
          </h1>
          <p className="text-lg text-slate-600 leading-relaxed">
            Motion tutorials, Start Here journeys, quick actions, and answers for guests, organizers,
            vendors, and scanners. All in one place. Open Customer Service anytime for platform help.
          </p>
          <Link
            href="/guide/how-celeventic-works"
            className="inline-flex text-sm font-semibold text-brand-800 hover:underline"
          >
            See How Celeventic Works →
          </Link>
        </header>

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
          initialRole={initialRole ?? "ALL"}
          categories={categories}
          preferredRole={preferredRole}
        />

        {showClassicFaq && <GuideFaqAccordion />}

        <p className="text-center text-sm text-slate-500 pb-4">
          Still need help? Use{" "}
          <span className="font-medium text-slate-700">Customer Service</span>, email{" "}
          <a href="mailto:support@celeventic.com" className="text-brand-700 hover:underline">
            support@celeventic.com
          </a>
          , WhatsApp or call{" "}
          <a href={guideSupportCallHref()} className="text-brand-700 hover:underline font-medium">
            {GUIDE_SUPPORT_CONTACT.displayPhone}
          </a>
          , or{" "}
          <a
            href={guideSupportWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-700 hover:underline"
          >
            chat on WhatsApp
          </a>
          .
        </p>
      </div>

      <GuideAssistantChat />
    </div>
  );
}
