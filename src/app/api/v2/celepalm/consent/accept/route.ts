import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { handleConsentAccept } from "@/lib/celepalm/consent-handlers";
import { readJsonBody } from "@/lib/celepalm/consent-request";
import { getCelePalmConsentStore } from "@/lib/celepalm/consent-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Records the signed-in user's CelePalm policy acceptance. No biometric payload. */
export async function POST(req: Request) {
  const session = await getSession();
  const parsed = await readJsonBody(req);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const outcome = handleConsentAccept(session, parsed.body, getCelePalmConsentStore());
  return NextResponse.json(outcome.body, { status: outcome.status });
}
