import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { handleConsentWithdraw } from "@/lib/celepalm/consent-handlers";
import { readJsonBody } from "@/lib/celepalm/consent-request";
import { getCelePalmConsentStore } from "@/lib/celepalm/consent-store";
import { withdrawCelePalmLifecycle } from "@/services/celepalm/lifecycle.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Clears the signed-in user's active CelePalm consent. Does not store biometrics. */
export async function POST(req: Request) {
  const session = await getSession();
  const parsed = await readJsonBody(req);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const outcome = handleConsentWithdraw(session, parsed.body, getCelePalmConsentStore());
  if (outcome.status === 200 && session?.user?.id) {
    await withdrawCelePalmLifecycle(session.user.id).catch(() => undefined);
  }
  return NextResponse.json(outcome.body, { status: outcome.status });
}
