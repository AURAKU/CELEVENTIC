import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { TicketPublishingError } from "@/lib/ticketing-publishing";
import { DraftAccessError } from "@/services/ticketing-studio/draft.service";
import { PublishingAccessError } from "./publishing.service";

export async function publishingUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return session?.user?.id ?? null;
}

export function publishingFailure(error: unknown): { status: number; error: string } {
  if (error instanceof PublishingAccessError || error instanceof DraftAccessError) {
    return { status: error.status, error: error.message };
  }
  if (error instanceof TicketPublishingError) {
    return { status: 400, error: error.message };
  }
  const message = error instanceof Error ? error.message : "Failed";
  return { status: 400, error: message };
}

export function rejectUnknownKeys(body: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new TicketPublishingError("Request is invalid");
  }
  const record = body as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!allowed.includes(key)) throw new TicketPublishingError("Locked ticket fields are server-controlled");
  }
  return record;
}
