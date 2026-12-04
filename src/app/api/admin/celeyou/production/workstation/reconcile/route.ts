import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import { reconcileEncodingOperation } from "@/services/celeyou-production/encoding.service";

export const dynamic = "force-dynamic";

const reconcileSchema = z.object({
  operationId: z.string().min(1),
  observedTagState: z.enum([
    "BLANK",
    "FORMATTED_EMPTY",
    "UNFORMATTED",
    "ENCODED_MATCHING",
    "ENCODED_CONFLICTING",
    "READ_ONLY",
    "LOCKED",
    "PASSWORD_PROTECTED",
    "UNSUPPORTED",
    "INSUFFICIENT_MEMORY",
    "DAMAGED",
  ]),
  observedNdefUrl: z.string().max(500).nullable().optional(),
  observedChipUid: z.string().max(64).nullable().optional(),
  // Accepted for backwards compatibility but ignored: reconciliation is always OPERATOR_ATTESTED.
  // Only a hardware result reported by the workstation agent can produce AUTO_VERIFIED.
  verificationSource: z.enum(["HARDWARE_READBACK", "OPERATOR_ATTESTED"]).optional(),
  notes: z.string().min(5).max(1000),
  quarantineOnMismatch: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_NFC_VERIFY);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = reconcileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid reconciliation payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const correlationId = randomUUID();
    const data = await reconcileEncodingOperation({
      ...parsed.data,
      actorUserId: session.user.id,
      correlationId,
    });
    return NextResponse.json({ success: true, data, correlationId });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
