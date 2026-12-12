export const MEMORYBOOK_ACCESS_MODES = ["PUBLIC", "FAMILY", "PASSWORD", "ADMISSION"] as const;
export type MemoryBookAccessMode = (typeof MEMORYBOOK_ACCESS_MODES)[number];

export const EXPORT_PROFILES = ["DIGITAL", "PRINT"] as const;
export type ExportProfileName = (typeof EXPORT_PROFILES)[number];

export const EXPORT_STATUSES = ["QUEUED", "RUNNING", "READY", "FAILED"] as const;
export type ExportJobStatus = (typeof EXPORT_STATUSES)[number];

export type PageOrientation = "portrait" | "landscape";

/**
 * Server-side access policy stored on the book.
 * Secrets are scrypt encodings (`scrypt$salt$hash`) produced by `hashAccessSecret`.
 * PUBLIC ignores every secret field.
 */
export type MemoryBookAccessPolicy = {
  mode: MemoryBookAccessMode;
  /** FAMILY or PASSWORD verifier. */
  secretHash?: string;
  /** ADMISSION verifiers. Empty means fail closed. */
  admissionSecretHashes?: string[];
};

export type AccessPresentation = {
  familyCode?: string | null;
  password?: string | null;
  admissionCredential?: string | null;
};

export type AccessDecision = {
  allowed: boolean;
  mode: MemoryBookAccessMode;
  reason:
    | "PUBLIC"
    | "FAMILY_OK"
    | "PASSWORD_OK"
    | "ADMISSION_OK"
    | "ORGANIZER"
    | "MISSING_CREDENTIAL"
    | "INVALID_CREDENTIAL"
    | "ADMISSION_NOT_CONFIGURED"
    | "POLICY_CLOSED";
};

export type MemoryBookRecord = {
  id: string;
  eventId: string;
  eventType: string;
  organizerId?: string | null;
  title: string;
  /** Stable public identifier. Publishing a new revision must not change it. */
  publicId: string;
  publishedRevisionId: string | null;
  accessPolicyJson: MemoryBookAccessPolicy;
  format: string;
  widthMm: number;
  heightMm: number;
};

export type SnapshotBlockKind =
  | "heading"
  | "text"
  | "image"
  | "caption"
  | "pageNumber"
  | "video"
  | "music"
  | "animation";

export type SnapshotBlock = {
  id: string;
  kind: SnapshotBlockKind;
  text?: string;
  color?: string;
  imageBytesBase64?: string;
  /** Local test or staging file. Only paths under /tmp (or os.tmpdir()) are read. */
  imagePath?: string;
  posterBytesBase64?: string;
  posterPath?: string;
  caption?: string;
  /** Drawn only when the published snapshot already contains it. Never invented. */
  transcript?: string;
  /** Video or music location. Never copied into the PDF or the QR payload. */
  mediaUrl?: string;
};

export type SnapshotPage = {
  id: string;
  chapterTitle?: string;
  orientation?: PageOrientation;
  widthMm?: number;
  heightMm?: number;
  marginMm?: number;
  /** Overflow flag already stored on the page. Export does not invent pages to clear it. */
  overflow?: boolean;
  showPageNumber?: boolean;
  backgroundColor?: string;
  blocks: SnapshotBlock[];
};

/** Immutable published document. Pages are in reading order. */
export type MemoryBookSnapshot = {
  revisionId: string;
  publicId: string;
  title: string;
  format: string;
  widthMm: number;
  heightMm: number;
  orientation: PageOrientation;
  marginMm: number;
  /** Serif unless the published design uses the sans text face. */
  typeface?: "serif" | "sans";
  bodySizePt?: number;
  headingSizePt?: number;
  pages: SnapshotPage[];
};

export type MissingAsset = {
  pageId: string;
  blockId: string;
  reason: "missing" | "path-not-allowed" | "unreadable";
};

export type ExcludedBlock = {
  pageId: string;
  blockId: string;
  kind: "video" | "music" | "animation";
  /** True when a poster, caption, or transcript from the snapshot was available to draw. */
  staticFallback: boolean;
};

export type ExportPreview = {
  pageCount: number;
  snapshotPageCount: number;
  pageCountMatches: boolean;
  overflowPageIds: string[];
  clippedPageIds: string[];
  missingAssets: MissingAsset[];
  excluded: ExcludedBlock[];
  profile: ExportProfileName;
  imageMaxEdgePx: number;
  jpegQuality: number;
};

export type RecordedExportEventType =
  | "export_queued"
  | "export_ready"
  | "export_failed"
  | "export_retried"
  | "download_granted"
  | "download_denied"
  | "qr_rendered";

export type RecordedExportEvent = {
  type: RecordedExportEventType;
  publicId: string;
  jobId?: string;
  at: string;
  reason?: "access" | "token" | "not_ready";
};

export type PublicExportJob = {
  id: string;
  bookId: string;
  publicId: string;
  revisionId: string;
  profile: ExportProfileName;
  orientation: PageOrientation;
  status: ExportJobStatus;
  progress: number;
  attempt: number;
  failure: string | null;
  createdAt: string;
  updatedAt: string;
  preview: ExportPreview | null;
};
