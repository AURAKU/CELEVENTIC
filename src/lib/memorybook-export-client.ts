/**
 * Browser helper for MemoryBook PDF export.
 * Uses the existing /api/funeral-memorybook-export routes.
 * The download token is kept only for this request; it is not stored in the URL.
 */

import { MEMORYBOOK_EXPORT_API } from "@/components/funeral/memorybook-dashboard/paths";

export type MemoryBookExportProfile = "DIGITAL" | "PRINT";

export type MemoryBookExportAccess = {
  password?: string;
  familyCode?: string;
  admissionCredential?: string;
};

export type MemoryBookPdfResult =
  | { ok: true; blob: Blob; filename: string; jobId: string; profile: MemoryBookExportProfile }
  | { ok: false; message: string; code?: string };

type ExportApiErrorBody = {
  error?: unknown;
  message?: unknown;
  failure?: unknown;
};

function accessHeaders(access?: MemoryBookExportAccess): Record<string, string> {
  const headers: Record<string, string> = {};
  if (access?.password?.trim()) headers["x-memorybook-password"] = access.password.trim();
  if (access?.familyCode?.trim()) headers["x-memorybook-family-code"] = access.familyCode.trim();
  if (access?.admissionCredential?.trim()) headers["x-memorybook-admission"] = access.admissionCredential.trim();
  return headers;
}

/** Prefer the API's human message (or job failure) over a generic studio/reader fallback. */
function failureFromPayload(
  payload: ExportApiErrorBody | null,
  fallback: string
): { message: string; code?: string } {
  const code = typeof payload?.error === "string" ? payload.error : undefined;
  const fromMessage = typeof payload?.message === "string" ? payload.message.trim() : "";
  const fromFailure = typeof payload?.failure === "string" ? payload.failure.trim() : "";
  return { message: fromMessage || fromFailure || fallback, code };
}

/**
 * Queue a DIGITAL or PRINT export, then download the PDF with the one-time token.
 */
export async function downloadMemoryBookPdf(input: {
  publicId: string;
  profile: MemoryBookExportProfile;
  access?: MemoryBookExportAccess;
  orientation?: "portrait" | "landscape";
}): Promise<MemoryBookPdfResult> {
  const publicId = input.publicId.trim();
  if (!publicId || publicId.startsWith("draft-")) {
    return { ok: false, message: "Publish this MemoryBook before exporting a PDF." };
  }

  const createHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...accessHeaders(input.access),
  };
  const body: Record<string, string> = { publicId, profile: input.profile };
  if (input.orientation) body.orientation = input.orientation;
  if (input.access?.password?.trim()) body.password = input.access.password.trim();
  if (input.access?.familyCode?.trim()) body.familyCode = input.access.familyCode.trim();
  if (input.access?.admissionCredential?.trim()) body.admissionCredential = input.access.admissionCredential.trim();

  let created: Response;
  try {
    created = await fetch(MEMORYBOOK_EXPORT_API.collection, {
      method: "POST",
      credentials: "same-origin",
      headers: createHeaders,
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, message: "The export service could not be reached." };
  }

  const payload = (await created.json().catch(() => null)) as
    | (ExportApiErrorBody & { id?: unknown; downloadToken?: unknown; status?: unknown })
    | null;
  if (!created.ok || !payload || typeof payload.id !== "string" || typeof payload.downloadToken !== "string") {
    const { message, code } = failureFromPayload(
      payload,
      created.status === 409
        ? "Publish a MemoryBook revision before exporting."
        : created.status === 404
          ? "MemoryBook was not found."
          : "PDF export failed."
    );
    return { ok: false, message, code };
  }

  let file: Response;
  try {
    file = await fetch(MEMORYBOOK_EXPORT_API.download(payload.id), {
      credentials: "same-origin",
      headers: {
        "x-memorybook-download-token": payload.downloadToken,
        ...accessHeaders(input.access),
      },
    });
  } catch {
    return { ok: false, message: "The PDF could not be downloaded." };
  }

  if (!file.ok) {
    const downloadError = (await file.json().catch(() => null)) as ExportApiErrorBody | null;
    const { message, code } = failureFromPayload(
      downloadError,
      file.status === 401
        ? "Download token is missing or invalid."
        : file.status === 409
          ? "This export is not ready to download."
          : "The PDF could not be downloaded."
    );
    return { ok: false, message, code: code ?? String(file.status) };
  }

  const blob = await file.blob();
  if (blob.size < 5 || blob.type.indexOf("pdf") < 0 && !(await looksLikePdf(blob))) {
    return { ok: false, message: "The export did not return a PDF." };
  }

  const disposition = file.headers.get("Content-Disposition") ?? "";
  const named = /filename="([^"]+)"/i.exec(disposition)?.[1];
  const filename = named || `memorybook-${publicId}-${input.profile.toLowerCase()}.pdf`;
  return { ok: true, blob, filename, jobId: payload.id, profile: input.profile };
}

export function saveBlobAsFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.click();
  URL.revokeObjectURL(url);
}

async function looksLikePdf(blob: Blob): Promise<boolean> {
  const head = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === "%PDF-";
}
