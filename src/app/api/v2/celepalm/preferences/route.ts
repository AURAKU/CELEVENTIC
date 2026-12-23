import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import {
  getCelePalmChannelPreference,
  revokeCelePalmChannel,
  upsertCelePalmChannelPreference,
} from "@/services/celepalm/channel-preference.service";
import { withdrawCelePalmLifecycle } from "@/services/celepalm/lifecycle.service";
import { notificationService } from "@/services/notifications/notification.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchSchema = z.object({
  publicDiscoveryOptIn: z.boolean().optional(),
  paymentRecipientOptIn: z.boolean().optional(),
  suspend: z.boolean().optional(),
  revoke: z.boolean().optional(),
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
    await withdrawCelePalmLifecycle(userId);
    await revokeCelePalmChannel(userId);
    await notificationService
      .notify(userId, {
        title: "CelePalm revoked",
        message: "CelePalm credentials and discovery preferences were revoked. QR and NFC still work.",
        type: "CELEPALM",
        link: "/dashboard/celeid/celepalm",
      })
      .catch(() => undefined);
    const data = await getCelePalmChannelPreference(userId);
    return NextResponse.json({ success: true, data: { ...data, templatesStored: false } });
  }
  const data = await upsertCelePalmChannelPreference(userId, parsed.data);
  return NextResponse.json({ success: true, data: { ...data, templatesStored: false } });
}
