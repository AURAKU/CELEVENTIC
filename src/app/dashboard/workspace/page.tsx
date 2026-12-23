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
import Link from "next/link";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { resolveTranslation } from "@/lib/i18n/translate";

/**
 * Professional EventOS workspace — preserved organizer dashboards.
 * Consumer super-app home lives at /dashboard when unified shell is enabled.
 */
export default async function EventWorkspacePage() {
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
  const { locale, messages } = await getSafeServerI18nState();
  const t = (key: string, params?: Record<string, string | number>) =>
    resolveTranslation(key, locale, messages[locale], params);

  if (accountType === "VENDOR" || user?.role === "VENDOR") {
    return <VendorDashboardHome firstName={firstName} />;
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-slate-600 dark:text-slate-300">
          {t("dashboard.workspace_banner")}
        </p>
        <Link href="/dashboard" className="font-semibold text-[#0B8A83] hover:underline">
          {t("dashboard.workspace_home")}
        </Link>
      </div>
      {accountType === "EVENT_OWNER" ? (
        <EventOwnerDashboard {...dashProps} />
      ) : accountType === "ORGANIZATION" ? (
        <OrganizationDashboard {...dashProps} />
      ) : (
        <OrganizerDashboard {...dashProps} />
      )}
    </div>
  );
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
