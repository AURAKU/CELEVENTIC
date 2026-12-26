import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { verifyCelePalmEnrollmentStepUp } from "@/services/celepalm/enrollment-step-up.service";
import {
  getPalmManagementView,
  revokePalmSide,
  setPalmSideDisabled,
  setPrimaryPalmSide,
  updatePalmPermissions,
} from "@/services/celepalm/palm-management.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set-primary"),
    side: z.enum(["LEFT", "RIGHT"]),
    password: z.string().min(1).max(200).optional(),
    pin: z.string().regex(/^\d{4,6}$/).optional(),
  }),
  z.object({
    action: z.literal("revoke-side"),
    side: z.enum(["LEFT", "RIGHT"]),
    password: z.string().min(1).max(200).optional(),
    pin: z.string().regex(/^\d{4,6}$/).optional(),
  }),
  z.object({
    action: z.literal("disable-side"),
    side: z.enum(["LEFT", "RIGHT"]),
    disabled: z.boolean(),
    password: z.string().min(1).max(200).optional(),
    pin: z.string().regex(/^\d{4,6}$/).optional(),
  }),
  z.object({
    action: z.literal("permissions"),
    accountVerification: z.boolean().optional(),
    eventAdmission: z.boolean().optional(),
    password: z.string().min(1).max(200).optional(),
    pin: z.string().regex(/^\d{4,6}$/).optional(),
  }),
]);

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await getPalmManagementView(session.user.id);
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = actionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid manage action." }, { status: 400 });
  const userId = session.user.id;
  const stepUp = await verifyCelePalmEnrollmentStepUp({
    userId,
    password: parsed.data.password,
    pin: parsed.data.pin,
  });
  if (!stepUp.ok) {
    return NextResponse.json({ error: stepUp.reason }, { status: 400 });
  }

  try {
    switch (parsed.data.action) {
      case "set-primary":
        await setPrimaryPalmSide(userId, parsed.data.side);
        break;
      case "revoke-side":
        await revokePalmSide(userId, parsed.data.side);
        break;
      case "disable-side":
        await setPalmSideDisabled(userId, parsed.data.side, parsed.data.disabled);
        break;
      case "permissions":
        await updatePalmPermissions(userId, {
          accountVerification: parsed.data.accountVerification,
          eventAdmission: parsed.data.eventAdmission,
        });
        break;
    }
    const data = await getPalmManagementView(userId);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Manage action failed." },
      { status: 400 }
    );
  }
}