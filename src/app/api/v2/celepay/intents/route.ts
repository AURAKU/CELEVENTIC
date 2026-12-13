import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createPrismaCelePayIntentRepository } from "@/services/celepay/intent.repository";
import {
  createCelePayIntent,
  intentActorId,
  listCelePayIntents,
} from "@/services/celepay/intent.service";

export const dynamic = "force-dynamic";

function refused(status: number, error: string) {
  return NextResponse.json(
    { success: false, error, journalWritten: false, moneyMoved: false, providerCalled: false },
    { status }
  );
}

/** Signed-in caller's drafts and cancellations. Other owners' rows are not returned. */
export async function GET(req: Request) {
  const session = await getSession();
  const ownerUserId = intentActorId(session?.user?.id);
  if (!ownerUserId) return refused(401, "Unauthorized");

  const statusRaw = new URL(req.url).searchParams.get("status");
  const status = statusRaw === "DRAFT" || statusRaw === "CANCELLED" ? statusRaw : undefined;
  try {
    const data = await listCelePayIntents(ownerUserId, createPrismaCelePayIntentRepository(), {
      page: new URL(req.url).searchParams.get("page"),
      status,
    });
    return NextResponse.json({ success: true, data });
  } catch {
    return refused(500, "Drafts could not be listed.");
  }
}

/** Signed-in caller stores a DRAFT. This route does not move money. */
export async function POST(req: Request) {
  const session = await getSession();
  const ownerUserId = intentActorId(session?.user?.id);
  if (!ownerUserId) return refused(401, "Unauthorized");

  const body = await req.json().catch(() => null);
  const raw = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  try {
    const data = await createCelePayIntent(
      {
        ownerUserId,
        recipientUserId: raw.recipientUserId,
        amountMinor: raw.amountMinor,
        currency: raw.currency,
        namespace: raw.namespace,
        expiresAt: raw.expiresAt,
      },
      createPrismaCelePayIntentRepository()
    );
    return NextResponse.json({ success: data.httpStatus === 201, data }, { status: data.httpStatus });
  } catch {
    return refused(500, "The draft could not be saved.");
  }
}
