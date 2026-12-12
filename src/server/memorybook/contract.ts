/**
 * Sibling contract for FuneralOS MemoryBook.
 * Import from `@/server/memorybook`. Do not invent a second event or invitation model.
 */

export const MEMORY_BOOK_SCHEMA_VERSION = 1;

export const MEMORY_BOOK_FORMATS = ["PORTRAIT", "LANDSCAPE"] as const;
export type MemoryBookFormat = (typeof MEMORY_BOOK_FORMATS)[number];

export const MEMORY_BOOK_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export type MemoryBookStatus = (typeof MEMORY_BOOK_STATUSES)[number];

export const MEMORY_BOOK_PAGE_TYPES = [
  "COVER",
  "BACK_COVER",
  "DEDICATION",
  "PROGRAMME",
  "BIOGRAPHY",
  "EARLY_LIFE",
  "EDUCATION",
  "CAREER",
  "FAMILY",
  "FAITH",
  "TIMELINE",
  "FAMILY_TRIBUTE",
  "PROFESSIONAL_TRIBUTE",
  "GALLERY",
  "VIDEO",
  "HYMN",
  "BURIAL",
  "ACKNOWLEDGEMENT",
  "CLOSING",
  "CUSTOM",
] as const;
export type MemoryBookPageType = (typeof MEMORY_BOOK_PAGE_TYPES)[number];

export const MEMORY_BOOK_MEDIA_KINDS = ["IMAGE", "VIDEO", "AUDIO"] as const;
export type MemoryBookMediaKind = (typeof MEMORY_BOOK_MEDIA_KINDS)[number];

export const MEMORY_BOOK_CONTRIBUTION_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "REVISION_REQUESTED",
] as const;
export type MemoryBookContributionStatus = (typeof MEMORY_BOOK_CONTRIBUTION_STATUSES)[number];

export const MEMORY_BOOK_EXPORT_PROFILES = ["DIGITAL", "PRINT"] as const;
export type MemoryBookExportProfile = (typeof MEMORY_BOOK_EXPORT_PROFILES)[number];

export const MEMORY_BOOK_EXPORT_STATUSES = ["QUEUED", "RUNNING", "READY", "FAILED"] as const;
export type MemoryBookExportStatus = (typeof MEMORY_BOOK_EXPORT_STATUSES)[number];

/** Timing and audience policies. A book has one mode. Timing modes may also set audience. */
export const MEMORY_BOOK_ACCESS_MODES = [
  "IMMEDIATE",
  "SCHEDULED",
  "FUNERAL_DAY",
  "POST_SERVICE",
  "POST_EVENT",
  "FAMILY",
  "PASSWORD",
  "PUBLIC",
  "ADMISSION",
] as const;
export type MemoryBookAccessMode = (typeof MEMORY_BOOK_ACCESS_MODES)[number];

export const MEMORY_BOOK_AUDIENCES = ["PUBLIC", "FAMILY", "PASSWORD", "ADMISSION", "PRIVATE"] as const;
export type MemoryBookAudience = (typeof MEMORY_BOOK_AUDIENCES)[number];

export const MEMORY_BOOK_ACCESS_PURPOSES = ["json", "media", "download"] as const;
export type MemoryBookAccessPurpose = (typeof MEMORY_BOOK_ACCESS_PURPOSES)[number];

/** Structural starter. Empty blocks — no biographical facts are generated. */
export const MEMORY_BOOK_STARTER_PAGE_TYPES = [
  "COVER",
  "DEDICATION",
  "BIOGRAPHY",
  "GALLERY",
  "CLOSING",
] as const satisfies readonly MemoryBookPageType[];

export const DEFAULT_MEMORY_BOOK_FORMAT: MemoryBookFormat = "PORTRAIT";
export const DEFAULT_PORTRAIT_MM = { widthMm: 210, heightMm: 297 } as const;
export const DEFAULT_LANDSCAPE_MM = { widthMm: 297, heightMm: 210 } as const;
export const DEFAULT_READING_EXPERIENCE = "PAGE_TURN";

export type MemoryBookEntitlements = {
  pageAllowance: number | null;
  storageBytes: number | null;
  hostingPeriodDays: number | null;
};

export type MemoryBookAccessPolicy = {
  mode: MemoryBookAccessMode;
  audience: MemoryBookAudience | null;
  availableFrom: string | null;
  availableUntil: string | null;
  serviceEndsAt: string | null;
  timeZone: string | null;
  passwordSalt: string | null;
  passwordHash: string | null;
  entitlements: MemoryBookEntitlements;
};

export type MemoryBookBlock = {
  id: string;
  kind: string;
  text?: string;
  mediaId?: string;
  /** Studio fields kept in the existing blocks JSON. No new columns. */
  type?: string;
  content?: string;
  role?: string;
  time?: string;
  column?: number;
  flowGroupId?: string;
};

export type MemoryBookPageState = {
  id: string;
  chapterId: string | null;
  sortOrder: number;
  pageType: MemoryBookPageType;
  layoutJson: Record<string, unknown>;
  blocksJson: MemoryBookBlock[];
};

export type MemoryBookChapterState = {
  id: string;
  title: string;
  sortOrder: number;
};

/** Live multi-page document. publicId is not stored here; it lives on the book row. */
export type MemoryBookDocument = {
  title: string;
  format: MemoryBookFormat;
  widthMm: number;
  heightMm: number;
  readingExperience: string;
  designTokens: Record<string, unknown>;
  chapters: MemoryBookChapterState[];
  pages: MemoryBookPageState[];
};

export type MemoryBookHistoryEntry = {
  at: string;
  label: string;
  document: MemoryBookDocument;
};

/** Draft undo/redo log. Stored on the mutable revision (number 0) snapshotJson. */
export type MemoryBookDraftHistory = {
  kind: "DRAFT_HISTORY";
  schemaVersion: number;
  cursor: number;
  entries: MemoryBookHistoryEntry[];
};

export type MemoryBookSnapshotMedia = {
  id: string;
  kind: MemoryBookMediaKind;
  storageKey: string;
  posterKey: string | null;
  caption: string;
  transcript: string | null;
  attribution: string;
};

export type MemoryBookSnapshotContribution = {
  id: string;
  contributorId: string;
  kind: string;
  payload: unknown;
};

/** Frozen at publish. Later draft edits must not write this object. */
export type MemoryBookPublishedSnapshot = {
  kind: "PUBLISHED";
  schemaVersion: number;
  publicId: string;
  revisionNumber: number;
  publishedAt: string;
  document: MemoryBookDocument;
  media: MemoryBookSnapshotMedia[];
  contributions: MemoryBookSnapshotContribution[];
};

export type MemoryBookViewer = {
  userId?: string | null;
  role?: string | null;
  password?: string | null;
  now?: Date;
};

export type MemoryBookAccessDecision = {
  allowed: boolean;
  reason: string;
  code: string;
  requiresRegistration: boolean;
  requiresAdmission: boolean;
  public: boolean;
  purpose: MemoryBookAccessPurpose;
};

export class MemoryBookError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requiresRegistration: boolean;
  readonly requiresAdmission: boolean;

  constructor(
    message: string,
    options?: {
      status?: number;
      code?: string;
      requiresRegistration?: boolean;
      requiresAdmission?: boolean;
    }
  ) {
    super(message);
    this.name = "MemoryBookError";
    this.status = options?.status ?? 400;
    this.code = options?.code ?? "MEMORY_BOOK_ERROR";
    this.requiresRegistration = options?.requiresRegistration ?? false;
    this.requiresAdmission = options?.requiresAdmission ?? false;
  }
}

export function isMemoryBookPageType(value: string): value is MemoryBookPageType {
  return (MEMORY_BOOK_PAGE_TYPES as readonly string[]).includes(value);
}

export function isMemoryBookFormat(value: string): value is MemoryBookFormat {
  return (MEMORY_BOOK_FORMATS as readonly string[]).includes(value);
}

export function isMemoryBookAccessMode(value: string): value is MemoryBookAccessMode {
  return (MEMORY_BOOK_ACCESS_MODES as readonly string[]).includes(value);
}
