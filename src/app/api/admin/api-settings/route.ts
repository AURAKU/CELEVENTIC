import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession, requireIntegrationAdminSession } from "@/lib/require-admin";
import { createAuditLog } from "@/lib/audit";
import { integrationService } from "@/services/admin/integration.service";

/** @deprecated Prefer /api/admin/integrations and /api/admin/integrations/connect */
export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const integrations = await integrationService.list();
  const data = integrations.map((i) => ({
    provider: i.provider,
    label: i.label,
    isEnabled: i.isEnabled,
    envConfigured: i.hasEnvFallback,
    hasSecret: i.hasSecret,
    hasPublicKey: Boolean(i.publicKey),
    publicKey: i.publicKey,
    updatedAt: i.updatedAt,
  }));

  return NextResponse.json({ success: true, data });
}

export async function PATCH(req: Request) {
  const session = await requireIntegrationAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const { provider, isEnabled } = z
      .object({
        provider: z.string(),
        isEnabled: z.boolean(),
      })
      .parse(await req.json());

    const updated = await integrationService.connectByProvider({
      provider,
      isEnabled,
    });

    await createAuditLog({
      userId: session.user.id,
      action: "UPDATE",
      entity: "api_setting",
      entityId: provider,
      details: { isEnabled },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Update failed" },
      { status: 400 }
    );
  }
}
