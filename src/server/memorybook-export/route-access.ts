import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { MemoryBookExportError } from "./errors";
import { memoryBookExports } from "./store";
import type { AccessPresentation, ExportProfileName, MemoryBookRecord, MemoryBookSnapshot, PageOrientation } from "./types";

/** In-process mirror, or the published revision restored from the database after a restart. */
export async function publishedExportMirror(
  publicId: string
): Promise<{ book: MemoryBookRecord; snapshot: MemoryBookSnapshot } | null> {
  const existing = memoryBookExports.getPublished(publicId);
  if (existing) return existing;
  const { memoryBookService } = await import("@/server/memorybook/service");
  await memoryBookService.rehydrateExportMirror(publicId);
  return memoryBookExports.getPublished(publicId);
}

export async function organizerAuthorized(organizerId: string | null | undefined): Promise<boolean> {
  if (!organizerId) return false;
  const session = await getServerSession(authOptions);
  return session?.user?.id === organizerId;
}

export function presentedFrom(input: Record<string, unknown> | null | undefined): AccessPresentation {
  return {
    familyCode: text(input?.familyCode),
    password: text(input?.password),
    admissionCredential: text(input?.admissionCredential),
  };
}

export function presentedFromHeaders(req: Request): AccessPresentation {
  return {
    familyCode: header(req, "x-memorybook-family-code"),
    password: header(req, "x-memorybook-password"),
    admissionCredential: header(req, "x-memorybook-admission"),
  };
}

export function downloadTokenFrom(req: Request): string | null {
  return header(req, "x-memorybook-download-token") ?? new URL(req.url).searchParams.get("token");
}

export async function readJsonObject(req: Request): Promise<Record<string, unknown>> {
  const raw = await req.text();
  if (!raw.trim()) return {};
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new MemoryBookExportError("INVALID_INPUT", "Expected a JSON body.", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new MemoryBookExportError("INVALID_INPUT", "Expected a JSON object.", 400);
  }
  return body as Record<string, unknown>;
}

export function profileFrom(value: unknown): ExportProfileName {
  if (value === "DIGITAL" || value === "PRINT") return value;
  throw new MemoryBookExportError("INVALID_INPUT", "Profile must be DIGITAL or PRINT.", 400);
}

export function orientationFrom(value: unknown): PageOrientation | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (value === "portrait" || value === "landscape") return value;
  throw new MemoryBookExportError("INVALID_INPUT", "Orientation must be portrait or landscape.", 400);
}

export function exportErrorResponse(error: unknown): NextResponse {
  if (error instanceof MemoryBookExportError) {
    return NextResponse.json(
      { error: error.code, message: error.message, ...(error.jobId ? { jobId: error.jobId } : {}) },
      { status: error.status }
    );
  }
  console.error("memorybook-export");
  return NextResponse.json({ error: "EXPORT_FAILED", message: "MemoryBook export failed." }, { status: 500 });
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function header(req: Request, name: string): string | null {
  const value = req.headers.get(name)?.trim();
  return value ? value : null;
}
