export type MemoryBookAccessMode = "PUBLIC" | "FAMILY" | "PASSWORD" | "ADMISSION";

export type MemoryBookContributorStatus = "PENDING" | "APPROVED" | "REJECTED" | "REVISION_REQUESTED";

export type MemoryBookDashboardChapter = {
  id: string;
  title: string;
  pageCount: number;
};

export type MemoryBookDashboardMedia = {
  id: string;
  kind: "image" | "video" | "music" | "animation" | "other";
  label: string;
};

export type MemoryBookDashboardContributor = {
  id: string;
  name: string;
  status: MemoryBookContributorStatus;
  submittedAt?: string;
};

export type MemoryBookDashboardRevision = {
  id: string;
  label: string;
  createdAt?: string;
  published: boolean;
};

export type MemoryBookDashboardExportJob = {
  id: string;
  profile: "DIGITAL" | "PRINT";
  orientation: "portrait" | "landscape";
  status: "QUEUED" | "RUNNING" | "READY" | "FAILED";
  progress: number;
  attempt: number;
  failure: string | null;
  revisionId: string;
};

/**
 * Events the caller actually stored.
 * Pass null when no analytics store exists. An empty array is also an empty state.
 * This section never invents visitor or read counts.
 */
export type MemoryBookDashboardEvent = {
  type: string;
  at: string;
  jobId?: string;
  reason?: string;
};

export type MemoryBookDashboardSectionProps = {
  publicId: string;
  title: string;
  eventTitle?: string;
  eventType: string;
  format: string;
  widthMm: number;
  heightMm: number;
  overview?: string;
  chapters: MemoryBookDashboardChapter[];
  media: MemoryBookDashboardMedia[];
  contributors: MemoryBookDashboardContributor[];
  accessMode: MemoryBookAccessMode;
  publishedRevisionId: string | null;
  revisions: MemoryBookDashboardRevision[];
  exports?: MemoryBookDashboardExportJob[];
  recordedEvents?: MemoryBookDashboardEvent[] | null;
};
