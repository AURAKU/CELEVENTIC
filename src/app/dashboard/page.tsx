import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { eventService } from "@/services/events/event.service";
import { isPlatformAdmin } from "@/lib/rbac";
import { redirect } from "next/navigation";
import type { UserRole } from "@prisma/client";
import {
  EventOwnerDashboard,
  OrganizerDashboard,
  OrganizationDashboard,
  VendorDashboardHome,
} from "@/components/dashboard/role-dashboards";
import type { RecentEventSummary } from "@/components/dashboard/recent-events-list";
import {
  getEcosystemFeatureSnapshot,
  isUnifiedConsumerShellEnabled,
} from "@/lib/ecosystem/feature-flags";
import { buildAppLauncherItems } from "@/lib/ecosystem/app-launcher";
import { loadIntelligentHomeSummary } from "@/lib/ecosystem/load-intelligent-home";
import { ConsumerHomeClient } from "@/components/ecosystem/consumer-home-client";
import { dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return dashboardPageMetadata("dashboard.wrap_home_title");
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountType: true, onboardingCompletedAt: true, role: true },
  });

  if (!user?.onboardingCompletedAt && user?.role !== "VENDOR") {
    redirect("/dashboard/getting-started");
  }

  const userId = session.user.id;
  const firstName = session.user.name?.split(" ")[0] ?? "there";
  const accountType = user?.accountType ?? "ORGANIZER";
  const role = (user?.role ?? session.user.role) as UserRole;
  const admin = isPlatformAdmin(role);

  if (accountType === "VENDOR" || user?.role === "VENDOR") {
    return <VendorDashboardHome firstName={firstName} />;
  }

  // UX-1C: unified consumer home (dev default ON; production requires explicit env)
  if (isUnifiedConsumerShellEnabled()) {
    const [homeSummary, featureFlags] = await Promise.all([
      loadIntelligentHomeSummary(userId, session.user.name),
      Promise.resolve(getEcosystemFeatureSnapshot()),
    ]);
    return (
      <ConsumerHomeClient
        summary={homeSummary}
        featureFlags={featureFlags}
        launcherItems={buildAppLauncherItems()}
      />
    );
  }

  const [stats, events] = await Promise.all([
    eventService.getDashboardStats(userId),
    loadRecentEvents(userId),
  ]);

  const dashProps = {
    firstName,
    stats,
    events,
    userId,
    isAdmin: admin,
    canEditEvents: true,
  };

  switch (accountType) {
    case "EVENT_OWNER":
      return <EventOwnerDashboard {...dashProps} />;
    case "ORGANIZATION":
      return <OrganizationDashboard {...dashProps} />;
    case "ORGANIZER":
    default:
      return <OrganizerDashboard {...dashProps} />;
  }
}

async function loadRecentEvents(userId: string): Promise<RecentEventSummary[]> {
  const result = await eventService.getOrganizerEvents(userId, 1, 8);
  return result.items.map((e) => ({
    id: e.id,
    title: e.title,
    startDate: e.startDate,
    status: e.status,
    organizerId: e.organizerId,
    _count: e._count,
  }));
}
