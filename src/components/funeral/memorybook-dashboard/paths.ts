import { assertMemoryBookPublicId } from "@/lib/memorybook-qr";

/**
 * Document API paths owned by src/app/api/funeral-memorybook.
 * This dashboard calls them. It does not implement them.
 */
function publicSegment(publicId: string): string {
  return encodeURIComponent(assertMemoryBookPublicId(publicId));
}

function contributionSegment(contributionId: string): string {
  const id = contributionId.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(id)) {
    throw new Error("Invalid contribution id.");
  }
  return encodeURIComponent(id);
}

export const MEMORYBOOK_DOCUMENT_API = {
  book: (publicId: string) => `/api/funeral-memorybook/${publicSegment(publicId)}`,
  revisions: (publicId: string) => `/api/funeral-memorybook/${publicSegment(publicId)}/revisions`,
  access: (publicId: string) => `/api/funeral-memorybook/${publicSegment(publicId)}/access`,
  publish: (publicId: string) => `/api/funeral-memorybook/${publicSegment(publicId)}/publish`,
  approve: (publicId: string, contributionId: string) =>
    `/api/funeral-memorybook/${publicSegment(publicId)}/contributions/${contributionSegment(contributionId)}/approve`,
  reject: (publicId: string, contributionId: string) =>
    `/api/funeral-memorybook/${publicSegment(publicId)}/contributions/${contributionSegment(contributionId)}/reject`,
  revisionRequest: (publicId: string, contributionId: string) =>
    `/api/funeral-memorybook/${publicSegment(publicId)}/contributions/${contributionSegment(contributionId)}/revision-request`,
};

export const MEMORYBOOK_EXPORT_API = {
  collection: "/api/funeral-memorybook-export",
  preview: "/api/funeral-memorybook-export/preview",
  job: (jobId: string) => `/api/funeral-memorybook-export/${encodeURIComponent(jobId)}`,
  retry: (jobId: string) => `/api/funeral-memorybook-export/${encodeURIComponent(jobId)}/retry`,
  download: (jobId: string) => `/api/funeral-memorybook-export/${encodeURIComponent(jobId)}/download`,
  qr: (publicId: string, format: "png" | "svg" = "png") =>
    `/api/funeral-memorybook-qr?publicId=${encodeURIComponent(assertMemoryBookPublicId(publicId))}&format=${format}`,
};
