import { Permission } from "@/lib/rbac/types";
import { permissionsFor } from "@/lib/rbac/permissions";
import type { UserRole } from "@prisma/client";

export const PRODUCTION_OPERATIONAL_ROLES = [
  "PRODUCTION_MANAGER",
  "NFC_OPERATOR",
  "PRINT_OPERATOR",
  "QUALITY_INSPECTOR",
  "INVENTORY_MANAGER",
  "DISPATCH_OFFICER",
  "TECHNICAL_ADMIN",
  "AUDITOR",
  "SUPER_ADMIN",
] as const;

export type ProductionOperationalRole = (typeof PRODUCTION_OPERATIONAL_ROLES)[number];

export const ALL_PRODUCTION_PERMISSIONS: readonly Permission[] = [
  Permission.PRODUCTION_VIEW,
  Permission.PRODUCTION_MANAGE,
  Permission.PRODUCTION_ORDERS_CREATE,
  Permission.PRODUCTION_ORDERS_ASSIGN,
  Permission.PRODUCTION_BATCH_MANAGE,
  Permission.PRODUCTION_NFC_READ,
  Permission.PRODUCTION_NFC_WRITE,
  Permission.PRODUCTION_NFC_REWRITE,
  Permission.PRODUCTION_NFC_FORMAT,
  Permission.PRODUCTION_NFC_LOCK,
  Permission.PRODUCTION_NFC_VERIFY,
  Permission.PRODUCTION_CARD_REGISTER,
  Permission.PRODUCTION_CARD_REASSIGN,
  Permission.PRODUCTION_CARD_REVOKE,
  Permission.PRODUCTION_CARD_REPLACE,
  Permission.PRODUCTION_PRINT_MANAGE,
  Permission.PRODUCTION_QUALITY_APPROVE,
  Permission.PRODUCTION_INVENTORY_MANAGE,
  Permission.PRODUCTION_DISPATCH_MANAGE,
  Permission.PRODUCTION_WORKSTATION_MANAGE,
  Permission.PRODUCTION_HARDWARE_MANAGE,
  Permission.PRODUCTION_AUDIT_VIEW,
  Permission.PRODUCTION_ANALYTICS_VIEW,
] as const;

export const ELEVATED_PRODUCTION_PERMISSIONS: ReadonlySet<Permission> = new Set([
  Permission.PRODUCTION_NFC_LOCK,
  Permission.PRODUCTION_CARD_REASSIGN,
  Permission.PRODUCTION_WORKSTATION_MANAGE,
  Permission.PRODUCTION_HARDWARE_MANAGE,
]);

export const PRODUCTION_ROLE_LABELS: Record<ProductionOperationalRole, string> = {
  PRODUCTION_MANAGER: "Production Manager",
  NFC_OPERATOR: "NFC Operator",
  PRINT_OPERATOR: "Print Operator",
  QUALITY_INSPECTOR: "Quality Inspector",
  INVENTORY_MANAGER: "Inventory Manager",
  DISPATCH_OFFICER: "Dispatch Officer",
  TECHNICAL_ADMIN: "Technical Administrator",
  AUDITOR: "Auditor",
  SUPER_ADMIN: "Super Admin",
};

export const PRODUCTION_ROLE_PERMISSIONS: Record<ProductionOperationalRole, readonly Permission[]> = {
  PRODUCTION_MANAGER: [
    Permission.PRODUCTION_VIEW,
    Permission.PRODUCTION_MANAGE,
    Permission.PRODUCTION_ORDERS_CREATE,
    Permission.PRODUCTION_ORDERS_ASSIGN,
    Permission.PRODUCTION_BATCH_MANAGE,
    Permission.PRODUCTION_NFC_READ,
    Permission.PRODUCTION_NFC_WRITE,
    Permission.PRODUCTION_NFC_REWRITE,
    Permission.PRODUCTION_NFC_FORMAT,
    Permission.PRODUCTION_NFC_VERIFY,
    Permission.PRODUCTION_CARD_REGISTER,
    Permission.PRODUCTION_CARD_REASSIGN,
    Permission.PRODUCTION_CARD_REVOKE,
    Permission.PRODUCTION_CARD_REPLACE,
    Permission.PRODUCTION_PRINT_MANAGE,
    Permission.PRODUCTION_QUALITY_APPROVE,
    Permission.PRODUCTION_INVENTORY_MANAGE,
    Permission.PRODUCTION_DISPATCH_MANAGE,
    Permission.PRODUCTION_AUDIT_VIEW,
    Permission.PRODUCTION_ANALYTICS_VIEW,
  ],
  NFC_OPERATOR: [
    Permission.PRODUCTION_VIEW,
    Permission.PRODUCTION_NFC_READ,
    Permission.PRODUCTION_NFC_WRITE,
    Permission.PRODUCTION_NFC_REWRITE,
    Permission.PRODUCTION_NFC_FORMAT,
    Permission.PRODUCTION_NFC_VERIFY,
    Permission.PRODUCTION_CARD_REGISTER,
  ],
  PRINT_OPERATOR: [
    Permission.PRODUCTION_VIEW,
    Permission.PRODUCTION_PRINT_MANAGE,
  ],
  QUALITY_INSPECTOR: [
    Permission.PRODUCTION_VIEW,
    Permission.PRODUCTION_NFC_READ,
    Permission.PRODUCTION_NFC_VERIFY,
    Permission.PRODUCTION_QUALITY_APPROVE,
    Permission.PRODUCTION_AUDIT_VIEW,
  ],
  INVENTORY_MANAGER: [
    Permission.PRODUCTION_VIEW,
    Permission.PRODUCTION_INVENTORY_MANAGE,
    Permission.PRODUCTION_ANALYTICS_VIEW,
  ],
  DISPATCH_OFFICER: [
    Permission.PRODUCTION_VIEW,
    Permission.PRODUCTION_DISPATCH_MANAGE,
    Permission.PRODUCTION_CARD_REPLACE,
  ],
  TECHNICAL_ADMIN: [
    Permission.PRODUCTION_VIEW,
    Permission.PRODUCTION_MANAGE,
    Permission.PRODUCTION_NFC_READ,
    Permission.PRODUCTION_NFC_WRITE,
    Permission.PRODUCTION_NFC_REWRITE,
    Permission.PRODUCTION_NFC_FORMAT,
    Permission.PRODUCTION_NFC_LOCK,
    Permission.PRODUCTION_NFC_VERIFY,
    Permission.PRODUCTION_CARD_REGISTER,
    Permission.PRODUCTION_CARD_REASSIGN,
    Permission.PRODUCTION_CARD_REVOKE,
    Permission.PRODUCTION_CARD_REPLACE,
    Permission.PRODUCTION_WORKSTATION_MANAGE,
    Permission.PRODUCTION_HARDWARE_MANAGE,
    Permission.PRODUCTION_AUDIT_VIEW,
    Permission.PRODUCTION_ANALYTICS_VIEW,
  ],
  AUDITOR: [
    Permission.PRODUCTION_VIEW,
    Permission.PRODUCTION_AUDIT_VIEW,
    Permission.PRODUCTION_ANALYTICS_VIEW,
  ],
  SUPER_ADMIN: ALL_PRODUCTION_PERMISSIONS,
};

export type RoleAssignmentInput = {
  operationalRole: string;
  extraPermissions?: string[] | string;
  deniedPermissions?: string[] | string;
  isActive?: boolean;
};

function parsePermList(raw?: string[] | string): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function isProductionPermission(value: string): value is Permission {
  return (ALL_PRODUCTION_PERMISSIONS as readonly string[]).includes(value);
}

/**
 * Resolves effective production permissions for an authenticated user.
 * - Non-admin platform roles always receive [].
 * - SUPER_ADMIN always holds ALL_PRODUCTION_PERMISSIONS unless explicitly denied? Never bypasses SUPER_ADMIN.
 * - ADMIN with active ProductionRoleAssignment rows receives strictly the union of those operational roles (+ extra - denied),
 *   so assigning a user strictly as `AUDITOR` or `QUALITY_INSPECTOR` enforces least privilege in APIs.
 * - ADMIN with zero ProductionRoleAssignment rows receives baseline ADMIN production permissions from ROLE_PERMISSIONS.
 */
export function resolveEffectiveProductionPermissions(input: {
  userRole: UserRole;
  assignments?: readonly RoleAssignmentInput[];
}): Set<Permission> {
  if (input.userRole === "SUPER_ADMIN") {
    return new Set(ALL_PRODUCTION_PERMISSIONS);
  }
  if (input.userRole !== "ADMIN") {
    return new Set();
  }

  const active = (input.assignments ?? []).filter((row) => row.isActive !== false);
  if (active.length === 0) {
    return new Set(
      permissionsFor({ role: input.userRole }).filter((p): p is Permission =>
        isProductionPermission(p)
      )
    );
  }

  const granted = new Set<Permission>();
  const denied = new Set<Permission>();
  for (const row of active) {
    const roleKey = row.operationalRole as ProductionOperationalRole;
    const preset = PRODUCTION_ROLE_PERMISSIONS[roleKey];
    if (preset) {
      for (const perm of preset) granted.add(perm);
    }
    for (const extra of parsePermList(row.extraPermissions)) {
      if (isProductionPermission(extra)) granted.add(extra);
    }
    for (const deny of parsePermList(row.deniedPermissions)) {
      if (isProductionPermission(deny)) denied.add(deny);
    }
  }
  for (const d of denied) granted.delete(d);
  return granted;
}

export function hasProductionPermission(
  input: { userRole: UserRole; assignments?: readonly RoleAssignmentInput[] },
  permission: Permission
): boolean {
  return resolveEffectiveProductionPermissions(input).has(permission);
}
