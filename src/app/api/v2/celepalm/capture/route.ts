import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { handleSyntheticCapture } from "@/lib/celepalm/consent-handlers";
import { readJsonBody } from "@/lib/celepalm/consent-request";
import { getCelePalmConsentStore } from "@/lib/celepalm/consent-store";
import {
  CELEPALM_SIMULATOR_PRODUCTION_REFUSAL,
  isCelePalmSimulatorAllowed,
} from "@/lib/celepalm/simulator-guard";
import { CELEPALM_BIOMETRIC_MATCH_STATUS } from "../../../../../../packages/contracts/src/celepalm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Synthetic capture attempt for the signed-in user.
 * Always refuses. Does not open a camera or write a template.
 * Production never uses the research simulator.
 */
export async function POST(req: Request) {
  if (!isCelePalmSimulatorAllowed()) {
    return NextResponse.json(
      {
        status: "refused",
        availability: CELEPALM_BIOMETRIC_MATCH_STATUS,
        reason: CELEPALM_SIMULATOR_PRODUCTION_REFUSAL,
        hardware: "unconfigured",
        templateWritten: false,
        cameraInvoked: false,
        verified: false,
        authorizesPayments: false,
      },
      { status: 200 }
    );
  }
  const session = await getSession();
  const parsed = await readJsonBody(req);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const outcome = handleSyntheticCapture(session, parsed.body, getCelePalmConsentStore());
  return NextResponse.json(outcome.body, { status: outcome.status });
}
