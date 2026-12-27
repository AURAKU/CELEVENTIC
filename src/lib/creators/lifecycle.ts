/**
 * Publishing lifecycle for Celeventic Creators templates.
 * Catalogue listing uses PUBLISHED (and legacy APPROVED + isActive).
 */

export const TEMPLATE_LIFECYCLE_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "IN_REVIEW",
  "CHANGES_REQUESTED",
  "APPROVED",
  "PUBLISHED",
  "REJECTED",
  "SUSPENDED",
  "UNPUBLISHED",
  "ARCHIVED",
] as const;

export type TemplateLifecycleStatus = (typeof TEMPLATE_LIFECYCLE_STATUSES)[number];

export const CATALOGUE_VISIBLE_STATUSES: readonly TemplateLifecycleStatus[] = ["PUBLISHED"];

/** Existing DesignTemplate rows used APPROVED as the live catalogue state. */
export function isCatalogueVisible(
  status: string,
  isActive: boolean,
  approvalStatus?: string | null
): boolean {
  if (!isActive) return false;
  if (status === "PUBLISHED" || status === "APPROVED") return true;
  // Legacy seed and pre-lifecycle rows kept approvalStatus APPROVED while
  // lifecycleStatus remained DRAFT. Those rows are still the live catalogue.
  return approvalStatus === "APPROVED" && status === "DRAFT";
}

const CREATOR_TRANSITIONS: Record<TemplateLifecycleStatus, readonly TemplateLifecycleStatus[]> = {
  DRAFT: ["SUBMITTED", "ARCHIVED"],
  SUBMITTED: ["IN_REVIEW", "DRAFT", "APPROVED", "PUBLISHED", "REJECTED", "CHANGES_REQUESTED"],
  IN_REVIEW: ["CHANGES_REQUESTED", "APPROVED", "PUBLISHED", "REJECTED"],
  CHANGES_REQUESTED: ["SUBMITTED", "ARCHIVED"],
  APPROVED: ["PUBLISHED", "REJECTED", "SUSPENDED"],
  PUBLISHED: ["UNPUBLISHED", "SUSPENDED", "ARCHIVED"],
  REJECTED: ["DRAFT", "ARCHIVED"],
  SUSPENDED: ["PUBLISHED", "UNPUBLISHED", "ARCHIVED"],
  UNPUBLISHED: ["PUBLISHED", "ARCHIVED", "DRAFT"],
  ARCHIVED: [],
};

export function canTransitionLifecycle(
  from: TemplateLifecycleStatus,
  to: TemplateLifecycleStatus,
  actor: "creator" | "admin"
): boolean {
  if (from === to) return true;
  const allowed = CREATOR_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) return false;
  if (actor === "admin") return true;
  const creatorAllowed: TemplateLifecycleStatus[] = ["SUBMITTED", "DRAFT", "ARCHIVED"];
  return creatorAllowed.includes(to);
}

export function mapLegacyApproval(status: string): TemplateLifecycleStatus {
  if ((TEMPLATE_LIFECYCLE_STATUSES as readonly string[]).includes(status)) {
    return status as TemplateLifecycleStatus;
  }
  if (status === "PENDING") return "SUBMITTED";
  return "DRAFT";
}

export function toLegacyApprovalStatus(status: TemplateLifecycleStatus): "DRAFT" | "PENDING" | "APPROVED" | "REJECTED" {
  switch (status) {
    case "DRAFT":
    case "ARCHIVED":
    case "UNPUBLISHED":
      return "DRAFT";
    case "SUBMITTED":
    case "IN_REVIEW":
    case "CHANGES_REQUESTED":
      return "PENDING";
    case "APPROVED":
    case "PUBLISHED":
      return "APPROVED";
    case "REJECTED":
    case "SUSPENDED":
      return "REJECTED";
    default:
      return "DRAFT";
  }
}
