import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createPrismaCelePayIntentRepository } from "@/services/celepay/intent.repository";
import { cancelCelePayIntent, intentActorId } from "@/services/celepay/intent.service";

export const dynamic = "force-dynamic";

function refused(status: number, error: string) {
  return NextResponse.json(
    { success: false, error, journalWritten: false, moneyMoved: false, providerCalled: false },
    { status }
  );
}

/** Signed-in owner cancels their own draft. A second cancel is idempotent and moves no money. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  const ownerUserId = intentActorId(session?.user?.id);
  if (!ownerUserId) return refused(401, "Unauthorized");

  const { id } = await ctx.params;
  try {
    const data = await cancelCelePayIntent(
      { ownerUserId, intentId: id },
      createPrismaCelePayIntentRepository()
    );
    return NextResponse.json({ success: data.httpStatus === 200, data }, { status: data.httpStatus });
  } catch {
    return refused(500, "The draft could not be cancelled.");
  }
}
