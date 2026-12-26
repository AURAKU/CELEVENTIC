import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { verifyCelePalmEnrollmentStepUp } from "@/services/celepalm/enrollment-step-up.service";
import {
  listOwnerTerminals,
  registerOwnerTerminal,
  revokeOwnerTerminal,
} from "@/services/celepalm/terminal.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const registerSchema = z.object({
  action: z.literal("register"),
  label: z.string().min(1).max(80),
  kind: z.enum(["organizer", "merchant", "simulator", "unknown"]),
  hardwareClass: z.string().min(1).max(80),
  capabilities: z.array(z.enum(["ACCOUNT_VERIFY", "EVENT_ADMISSION", "PAYMENT_INTENT", "PALM_CAPTURE_RGB"])),
  merchantRef: z.string().max(120).optional(),
  organizerRef: z.string().max(120).optional(),
  eventRef: z.string().max(120).optional(),
  firmwareVersion: z.string().max(40).optional(),
  simulator: z.boolean().optional(),
  password: z.string().min(1).max(200).optional(),
  pin: z.string().regex(/^\d{4,6}$/).optional(),
});

const revokeSchema = z.object({
  action: z.literal("revoke"),
  terminalId: z.string().min(1).max(120),
  password: z.string().min(1).max(200).optional(),
  pin: z.string().regex(/^\d{4,6}$/).optional(),
});

const bodySchema = z.discriminatedUnion("action", [registerSchema, revokeSchema]);

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({
    success: true,
    data: {
      items: listOwnerTerminals(session.user.id),
      paymentAuthorizationCapable: false,
      honestNote: "Not every camera is a secure palm reader. Simulators stay isolated from production.",
    },
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid terminal payload." }, { status: 400 });
  const stepUp = await verifyCelePalmEnrollmentStepUp({
    userId: session.user.id,
    password: parsed.data.password,
    pin: parsed.data.pin,
  });
  if (!stepUp.ok) return NextResponse.json({ error: stepUp.reason }, { status: 400 });

  try {
    if (parsed.data.action === "register") {
      const data = await registerOwnerTerminal({
        ownerUserId: session.user.id,
        label: parsed.data.label,
        kind: parsed.data.kind,
        hardwareClass: parsed.data.hardwareClass,
        capabilities: parsed.data.capabilities,
        merchantRef: parsed.data.merchantRef,
        organizerRef: parsed.data.organizerRef,
        eventRef: parsed.data.eventRef,
        firmwareVersion: parsed.data.firmwareVersion,
        simulator: parsed.data.simulator,
      });
      return NextResponse.json({ success: true, data });
    }
    await revokeOwnerTerminal(session.user.id, parsed.data.terminalId);
    return NextResponse.json({ success: true, data: { revoked: true } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Terminal action failed." },
      { status: 400 }
    );
  }
}