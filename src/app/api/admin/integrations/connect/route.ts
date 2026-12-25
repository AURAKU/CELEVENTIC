import { NextResponse } from "next/server";
import { z } from "zod";
import { requireIntegrationAdminSession } from "@/lib/require-admin";
import { createAuditLog } from "@/lib/audit";
import { integrationService } from "@/services/admin/integration.service";

/**
 * One-step admin connect for catalog providers (Paystack, Resend, etc.).
 * Secrets are encrypted at rest. No .env or DB shell required.
 */
const schema = z.object({
  provider: z.string().min(2).max(64),
  publicKey: z.string().max(500).optional(),
  secret: z.string().max(2000).optional(),
  webhookUrl: z.string().url().optional().or(z.literal("")),
  webhookSecret: z.string().max(2000).optional(),
  isEnabled: z.boolean().optional(),
  config: z.record(z.unknown()).optional(),
  test: z.boolean().optional(),
});

export async function POST(req: Request) {
  const session = await requireIntegrationAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const body = schema.parse(await req.json());
    const snapshot = await integrationService.snapshotByProvider(body.provider.trim().toUpperCase());
    const integration = await integrationService.connectByProvider({
      provider: body.provider,
      publicKey: body.publicKey,
      secret: body.secret,
      webhookUrl: body.webhookUrl || undefined,
      webhookSecret: body.webhookSecret,
      isEnabled: body.isEnabled,
      config: body.config,
    });

    await createAuditLog({
      userId: session.user.id,
      action: "UPDATE",
      entity: "integration",
      entityId: integration.id,
      details: {
        provider: integration.provider,
        connectedVia: "admin_connect",
        hasSecret: integration.hasSecret,
        hasPublicKey: Boolean(integration.publicKey),
        tested: Boolean(body.test),
      },
    });

    let test: { ok: boolean; message: string; restoreOnFailure?: boolean } | null = null;
    if (body.test !== false) {
      test = await integrationService.testConnection(integration.id);
      if (!test.ok && test.restoreOnFailure !== false) {
        await integrationService.restoreSnapshot(snapshot, snapshot ? undefined : integration.id);
        const restored = snapshot
          ? await integrationService.getById(snapshot.id)
          : await integrationService.getById(integration.id);
        return NextResponse.json({
          success: false,
          error: test.message,
          data: { integration: restored ?? integration, test, restoredPrevious: Boolean(snapshot) },
        }, { status: 400 });
      }
    }

    return NextResponse.json({
      success: true,
      data: { integration, test },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Connect failed" },
      { status: 400 }
    );
  }
}
