import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { MemoryBookError } from "@/server/memorybook";
import { EventPermissionError } from "@/lib/workspace/event-access";

export function memoryBookErrorResponse(error: unknown) {
  if (error instanceof MemoryBookError) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
        requiresRegistration: error.requiresRegistration,
        requiresAdmission: error.requiresAdmission,
      },
      { status: error.status }
    );
  }
  if (error instanceof EventPermissionError) {
    return NextResponse.json({ error: error.message, code: "FORBIDDEN" }, { status: 403 });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: error.issues[0]?.message ?? "Invalid request", code: "INVALID" },
      { status: 400 }
    );
  }
  if (error instanceof Error && /do not have access|Unauthorized|Forbidden/i.test(error.message)) {
    const status = /Unauthorized/i.test(error.message) ? 401 : 403;
    return NextResponse.json({ error: error.message, code: status === 401 ? "UNAUTHORIZED" : "FORBIDDEN" }, { status });
  }
  console.error("[memorybook] request failed");
  return NextResponse.json({ error: "Memory book request failed", code: "MEMORY_BOOK_ERROR" }, { status: 500 });
}
