import { assertMemoryBookPublicId } from "@/lib/memorybook-qr";

/**
 * Document API implemented in src/app/api/funeral-memorybook.
 * Contributor review and access settings are operations on the document route.
 * Publish and the access check are their own routes.
 */
function publicSegment(publicId: string): string {
  return encodeURIComponent(assertMemoryBookPublicId(publicId));
}

export type MemoryBookReviewStatus = "APPROVED" | "REJECTED" | "REVISION_REQUESTED";

export const MEMORYBOOK_DOCUMENT_API = {
  book: (publicId: string) => `/api/funeral-memorybook/${publicSegment(publicId)}`,
  document: (publicId: string) => `/api/funeral-memorybook/${publicSegment(publicId)}/document`,
  media: (publicId: string) => `/api/funeral-memorybook/${publicSegment(publicId)}/media`,
  access: (publicId: string) => `/api/funeral-memorybook/${publicSegment(publicId)}/access`,
  publish: (publicId: string) => `/api/funeral-memorybook/${publicSegment(publicId)}/publish`,
};

export function reviewContributionBody(
  contributionId: string,
  status: MemoryBookReviewStatus,
  note?: string
): { type: "reviewContribution"; contributionId: string; status: MemoryBookReviewStatus; note?: string } {
  const id = contributionId.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(id)) {
    throw new Error("Invalid contribution id.");
  }
  return { type: "reviewContribution", contributionId: id, status, ...(note ? { note } : {}) };
}

export function accessPolicyBody(
  mode: "PUBLIC" | "FAMILY" | "PASSWORD" | "ADMISSION",
  password?: string
): { type: "accessPolicy"; accessPolicy: { mode: string; audience: string; password?: string } } {
  return {
    type: "accessPolicy",
    accessPolicy: {
      mode,
      audience: mode,
      ...(mode === "PASSWORD" && password ? { password } : {}),
    },
  };
}

export const MEMORYBOOK_EXPORT_API = {
  collection: "/api/funeral-memorybook-export",
  preview: "/api/funeral-memorybook-export/preview",
  job: (jobId: string) => `/api/funeral-memorybook-export/${encodeURIComponent(jobId)}`,
  retry: (jobId: string) => `/api/funeral-memorybook-export/${encodeURIComponent(jobId)}/retry`,
  download: (jobId: string) => `/api/funeral-memorybook-export/${encodeURIComponent(jobId)}/download`,
  qr: (publicId: string, format: "png" | "svg" = "png") =>
    `/api/funeral-memorybook-qr?publicId=${encodeURIComponent(assertMemoryBookPublicId(publicId))}&format=${format}`,
};
