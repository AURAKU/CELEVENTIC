import { ProductionHubError } from "./errors";
import type {
  EncodingStatus,
  PhysicalCardLifecycleStatus,
  ProductionJobStatus,
  VerificationStatus,
} from "./types";

const JOB_TRANSITIONS: Record<ProductionJobStatus, readonly ProductionJobStatus[]> = {
  QUEUED: ["CLAIMED", "ARTWORK_PENDING", "AWAITING_ENCODING", "CANCELLED"],
  CLAIMED: ["QUEUED", "ARTWORK_PENDING", "ARTWORK_APPROVED", "AWAITING_ENCODING", "FAILED", "CANCELLED"],
  ARTWORK_PENDING: ["ARTWORK_APPROVED", "FAILED", "CANCELLED"],
  ARTWORK_APPROVED: ["AWAITING_ENCODING", "CLAIMED", "CANCELLED"],
  AWAITING_ENCODING: ["CLAIMED", "ENCODING", "FAILED", "CANCELLED"],
  ENCODING: ["ENCODED", "FAILED", "RECONCILIATION_REQUIRED"],
  ENCODED: ["AWAITING_VERIFICATION", "VERIFIED", "FAILED", "RECONCILIATION_REQUIRED"],
  AWAITING_VERIFICATION: ["VERIFIED", "FAILED", "RECONCILIATION_REQUIRED", "QUARANTINED"],
  VERIFIED: ["AWAITING_QUALITY_CONTROL", "QUALITY_APPROVED", "QUARANTINED"],
  AWAITING_QUALITY_CONTROL: ["QUALITY_APPROVED", "QUARANTINED", "FAILED"],
  QUALITY_APPROVED: ["PACKAGED", "QUARANTINED"],
  PACKAGED: ["DISPATCHED", "QUARANTINED"],
  DISPATCHED: ["DELIVERED", "QUARANTINED"],
  DELIVERED: ["COMPLETED", "QUARANTINED"],
  COMPLETED: [],
  FAILED: ["QUEUED", "AWAITING_ENCODING", "RECONCILIATION_REQUIRED", "QUARANTINED", "CANCELLED"],
  RECONCILIATION_REQUIRED: ["ENCODED", "VERIFIED", "FAILED", "QUARANTINED"],
  QUARANTINED: ["AWAITING_QUALITY_CONTROL", "FAILED", "CANCELLED"],
  CANCELLED: [],
};

const CARD_LIFECYCLE_TRANSITIONS: Record<
  PhysicalCardLifecycleStatus,
  readonly PhysicalCardLifecycleStatus[]
> = {
  IN_STOCK: ["RESERVED", "ASSIGNED", "LOST", "STOLEN", "DEFECTIVE", "RETIRED"],
  RESERVED: ["IN_STOCK", "ASSIGNED", "PRODUCED", "LOST", "STOLEN", "DEFECTIVE", "RETIRED"],
  ASSIGNED: ["RESERVED", "PRODUCED", "LOST", "STOLEN", "DEFECTIVE", "REPLACED", "RETIRED"],
  PRODUCED: ["ACTIVE", "SUSPENDED", "DEFECTIVE", "LOST", "STOLEN", "REPLACED", "RETIRED"],
  ACTIVE: ["SUSPENDED", "LOST", "STOLEN", "DEFECTIVE", "REPLACED", "RETIRED"],
  SUSPENDED: ["ACTIVE", "LOST", "STOLEN", "DEFECTIVE", "REPLACED", "RETIRED"],
  LOST: ["ACTIVE", "REPLACED", "RETIRED"],
  STOLEN: ["REPLACED", "RETIRED"],
  DEFECTIVE: ["REPLACED", "RETIRED"],
  REPLACED: ["RETIRED"],
  RETIRED: [],
};

const ENCODING_TRANSITIONS: Record<EncodingStatus, readonly EncodingStatus[]> = {
  NOT_STARTED: ["PENDING_COMMAND", "WRITING", "FAILED"],
  PENDING_COMMAND: ["WRITING", "FAILED", "WRITE_OUTCOME_UNKNOWN"],
  WRITING: ["WRITTEN_UNVERIFIED", "FAILED", "WRITE_OUTCOME_UNKNOWN"],
  WRITTEN_UNVERIFIED: ["VERIFIED", "FAILED", "WRITE_OUTCOME_UNKNOWN"],
  FAILED: ["PENDING_COMMAND", "WRITING", "WRITE_OUTCOME_UNKNOWN"],
  WRITE_OUTCOME_UNKNOWN: ["WRITTEN_UNVERIFIED", "VERIFIED", "FAILED"],
  VERIFIED: ["PENDING_COMMAND"], // controlled rewrite starts a new cycle
};

export function canTransitionJobStatus(
  from: ProductionJobStatus,
  to: ProductionJobStatus
): boolean {
  if (from === to) return true;
  return (JOB_TRANSITIONS[from] ?? []).includes(to);
}

export function assertJobTransition(
  from: ProductionJobStatus,
  to: ProductionJobStatus
): void {
  if (!canTransitionJobStatus(from, to)) {
    throw new ProductionHubError(
      "PRODUCTION_JOB_CONFLICT",
      `Invalid production job transition from ${from} to ${to}.`
    );
  }
}

export function canTransitionCardLifecycle(
  from: PhysicalCardLifecycleStatus,
  to: PhysicalCardLifecycleStatus
): boolean {
  if (from === to) return true;
  return (CARD_LIFECYCLE_TRANSITIONS[from] ?? []).includes(to);
}

export function assertCardLifecycleTransition(
  from: PhysicalCardLifecycleStatus,
  to: PhysicalCardLifecycleStatus
): void {
  if (!canTransitionCardLifecycle(from, to)) {
    throw new ProductionHubError(
      "PRODUCTION_JOB_CONFLICT",
      `Invalid physical card lifecycle transition from ${from} to ${to}.`
    );
  }
}

export function canTransitionEncodingStatus(
  from: EncodingStatus,
  to: EncodingStatus
): boolean {
  if (from === to) return true;
  return (ENCODING_TRANSITIONS[from] ?? []).includes(to);
}

export function assertCardCanBeMarkedProduced(input: {
  encodingStatus: EncodingStatus;
  verificationStatus: VerificationStatus;
}): void {
  const verified =
    input.encodingStatus === "VERIFIED" &&
    (input.verificationStatus === "AUTO_VERIFIED" ||
      input.verificationStatus === "OPERATOR_ATTESTED");
  if (!verified) {
    throw new ProductionHubError(
      "NDEF_VERIFICATION_FAILED",
      "A physical card cannot become PRODUCED or ACTIVE before readback/verification succeeds."
    );
  }
}

export function assertCardEligibleForDispatch(input: {
  lifecycleStatus: PhysicalCardLifecycleStatus;
  qualityStatus: string;
  verificationStatus: VerificationStatus;
}): void {
  if (input.qualityStatus !== "PASSED") {
    throw new ProductionHubError(
      "PRODUCTION_JOB_CONFLICT",
      "Card cannot be packaged or dispatched until Quality Control is PASSED."
    );
  }
  if (
    input.verificationStatus !== "AUTO_VERIFIED" &&
    input.verificationStatus !== "OPERATOR_ATTESTED"
  ) {
    throw new ProductionHubError(
      "NDEF_VERIFICATION_FAILED",
      "Card cannot be dispatched without verified NFC encoding."
    );
  }
  if (
    input.lifecycleStatus === "DEFECTIVE" ||
    input.lifecycleStatus === "LOST" ||
    input.lifecycleStatus === "STOLEN" ||
    input.lifecycleStatus === "REPLACED" ||
    input.lifecycleStatus === "RETIRED"
  ) {
    throw new ProductionHubError(
      "PRODUCTION_JOB_CONFLICT",
      `Card in ${input.lifecycleStatus} state cannot be dispatched.`
    );
  }
}
