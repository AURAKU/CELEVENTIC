import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canAccessAdminPanel, hasPermission, isPlatformAdmin } from "@/lib/rbac";
import type { Permission } from "@/lib/rbac/types";
import { hasProductionPermission } from "@/lib/celeyou-production/permissions";
import { prisma } from "@/lib/prisma";
import type { UserRole } from "@prisma/client";

/** Prefer live DB role so session JWT drift cannot block admin delete/edit. */
export async function requireAdminSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true, status: true },
  });
  if (!dbUser || dbUser.status === "SUSPENDED") return null;
  const role = (dbUser.role ?? session.user.role) as UserRole;
  if (!canAccessAdminPanel(role)) return null;

  return {
    ...session,
    user: { ...session.user, role },
  };
}

export async function requireSuperAdminSession() {
  const session = await requireAdminSession();
  if (!session || session.user.role !== "SUPER_ADMIN") return null;
  return session;
}

/**
 * Integration secrets are limited to platform ADMIN / SUPER_ADMIN.
 * No dedicated MANAGE_INTEGRATIONS permission exists; this matches existing
 * secret-management roles without inventing a second admin platform.
 */
export async function requireIntegrationAdminSession() {
  const session = await requireAdminSession();
  if (!session || !isPlatformAdmin(session.user.role)) return null;
  return session;
}

/** Admin panel plus a specific CeleYou permission. Enforced on APIs, not buttons. */
export async function requireCeleCardPermission(permission: Permission) {
  const session = await requireAdminSession();
  if (!session) return null;
  if (!hasPermission({ role: session.user.role }, permission)) return null;
  return session;
}

function parsePermissionJson(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Production Hub RBAC check.
 * Re-reads live DB role & active ProductionRoleAssignment records on every request
 * so mid-shift permission changes or suspensions take immediate effect.
 */
export async function requireProductionPermission(permission: Permission) {
  const session = await requireAdminSession();
  if (!session) return null;
  const assignments = await prisma.productionRoleAssignment.findMany({
    where: { userId: session.user.id, isActive: true },
    select: {
      operationalRole: true,
      extraPermissions: true,
      deniedPermissions: true,
      isActive: true,
    },
  });
  const allowed = hasProductionPermission(
    {
      userRole: session.user.role,
      assignments: assignments.map((row) => ({
        operationalRole: row.operationalRole,
        extraPermissions: parsePermissionJson(row.extraPermissions),
        deniedPermissions: parsePermissionJson(row.deniedPermissions),
        isActive: row.isActive,
      })),
    },
    permission
  );
  if (!allowed) return null;
  return session;
}
