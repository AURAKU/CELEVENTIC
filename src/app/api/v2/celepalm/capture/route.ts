import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { handleSyntheticCapture } from "@/lib/celepalm/consent-handlers";
import { readJsonBody } from "@/lib/celepalm/consent-request";
import { getCelePalmConsentStore } from "@/lib/celepalm/consent-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Synthetic capture attempt for the signed-in user.
 * Always refuses. Does not open a camera or write a template.
 */
export async function POST(req: Request) {
  const session = await getSession();
  const parsed = await readJsonBody(req);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const outcome = handleSyntheticCapture(session, parsed.body, getCelePalmConsentStore());
  return NextResponse.json(outcome.body, { status: outcome.status });
}
