import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import {
  getCelePalmChannelPreference,
  revokeCelePalmChannel,
  upsertCelePalmChannelPreference,
} from "@/services/celepalm/channel-preference.service";
import { withdrawCelePalmLifecycle } from "@/services/celepalm/lifecycle.service";
import { verifyCelePalmEnrollmentStepUp } from "@/services/celepalm/enrollment-step-up.service";
import { recordCelePalmSecurityActivity } from "@/services/celepalm/security-notify.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchSchema = z.object({
  publicDiscoveryOptIn: z.boolean().optional(),
  paymentRecipientOptIn: z.boolean().optional(),
  suspend: z.boolean().optional(),
  revoke: z.boolean().optional(),
  password: z.string().min(1).max(200).optional(),
  pin: z.string().regex(/^\d{4,6}$/).optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await getCelePalmChannelPreference(session.user.id);
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid preference update." }, { status: 400 });
  const userId = session.user.id;
  if (parsed.data.revoke) {
    const stepUp = await verifyCelePalmEnrollmentStepUp({
      userId,
      password: parsed.data.password,
      pin: parsed.data.pin,
    });
    if (!stepUp.ok) {
      return NextResponse.json({ error: stepUp.reason }, { status: 400 });
    }
    await withdrawCelePalmLifecycle(userId);
    await revokeCelePalmChannel(userId);
    await recordCelePalmSecurityActivity({
      userId,
      kind: "CONSENT_WITHDRAWN",
      detail: "preferences-revoke",
      notify: true,
    });
    const data = await getCelePalmChannelPreference(userId);
    return NextResponse.json({ success: true, data });
  }
  const data = await upsertCelePalmChannelPreference(userId, parsed.data);
  return NextResponse.json({ success: true, data });
}
