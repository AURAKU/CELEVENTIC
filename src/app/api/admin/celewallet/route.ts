import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/require-admin";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { celeWalletErrorResponse } from "@/lib/celewallet/http-errors";
import { getCeleWalletPgClient, toBigIntMinor } from "@/lib/celewallet/pg-pool";
import {
  approveAdminLedgerAdjustment,
  reconcileCeleWalletLedger,
  requestAdminLedgerAdjustment,
} from "@/services/celewallet/ledger-engine.service";
import { resolveRiskAlert } from "@/services/celewallet/risk-engine.service";
import { celepayApiProduct } from "@/lib/fintech/celepay-wallet";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const pg = getCeleWalletPgClient();
    const [accounts, journals, riskAlerts, adjustments, auditLogs, reconciliation] =
      await Promise.all([
        pg.$queryRaw<
          Array<{
            id: string;
            environment: string;
            owner_user_id: string | null;
            account_class: string;
            account_type: string;
            bucket: string;
            currency: string;
            status: string;
            balance_minor: bigint;
          }>
        >`
          SELECT id, environment, owner_user_id, account_class, account_type, bucket,
                 currency, status, balance_minor
          FROM cw_ledger_accounts
          WHERE environment = 'SANDBOX'
          ORDER BY updated_at DESC
          LIMIT 50
        `,
        pg.$queryRaw<
          Array<{
            id: string;
            reference: string;
            entry_type: string;
            currency: string;
            actor_user_id: string;
            description: string;
            reverses_entry_id: string | null;
            posted_at: Date;
          }>
        >`
          SELECT id, reference, entry_type, currency, actor_user_id, description,
                 reverses_entry_id, posted_at
          FROM cw_journal_entries
          WHERE environment = 'SANDBOX'
          ORDER BY posted_at DESC
          LIMIT 30
        `,
        pg.$queryRaw<
          Array<{
            id: string;
            user_id: string;
            transaction_ref: string | null;
            decision: string;
            risk_score: number;
            status: string;
            reasons_json: unknown;
            created_at: Date;
          }>
        >`
          SELECT id, user_id, transaction_ref, decision, risk_score, status, reasons_json, created_at
          FROM cw_risk_alerts
          WHERE environment = 'SANDBOX'
          ORDER BY created_at DESC
          LIMIT 30
        `,
        pg.$queryRaw<
          Array<{
            id: string;
            debit_account_id: string;
            credit_account_id: string;
            currency: string;
            amount_minor: bigint;
            reason: string;
            maker_user_id: string;
            checker_user_id: string | null;
            status: string;
            created_at: Date;
          }>
        >`
          SELECT id, debit_account_id, credit_account_id, currency, amount_minor,
                 reason, maker_user_id, checker_user_id, status, created_at
          FROM cw_admin_adjustments
          WHERE environment = 'SANDBOX'
          ORDER BY created_at DESC
          LIMIT 25
        `,
        pg.$queryRaw<
          Array<{
            id: string;
            actor_user_id: string;
            action: string;
            entity_type: string;
            entity_id: string;
            created_at: Date;
          }>
        >`
          SELECT id, actor_user_id, action, entity_type, entity_id, created_at
          FROM cw_financial_audit_logs
          WHERE environment = 'SANDBOX'
          ORDER BY created_at DESC
          LIMIT 30
        `,
        reconcileCeleWalletLedger("SANDBOX", pg),
      ]);

    return NextResponse.json({
      success: true,
      data: {
        product: celepayApiProduct(),
        environment: "SANDBOX",
        liveFinancialGate: isEcosystemFeatureEnabled("liveWallet") ? "ENABLED" : "BLOCKED_REGULATORY_GATE",
        providerHealth: [
          { partner: "INTERNAL_PG16_LEDGER", status: "HEALTHY", mode: "SANDBOX" },
          { partner: "MTN_MOMO", status: "GATED_PHASE_10_7", mode: "SANDBOX_CONTRACT_ONLY" },
          { partner: "PAYSTACK_HUBTEL_FLUTTERWAVE", status: "GATED_PHASE_10_7", mode: "COLLECTION_ONLY_NO_STORED_VALUE" },
        ],
        reconciliation: {
          accountsChecked: reconciliation.accountsChecked,
          unbalancedJournals: reconciliation.unbalancedJournals,
          mismatchCount: reconciliation.mismatches.length,
          trialBalanceDiffMinor: reconciliation.trialBalanceDebitsMinusCredits.toString(),
          reconciled: reconciliation.reconciled,
        },
        accounts: accounts.map((a) => ({
          id: a.id,
          environment: a.environment,
          owner_user_id: a.owner_user_id,
          account_class: a.account_class,
          account_type: a.account_type,
          bucket: a.bucket,
          currency: a.currency,
          status: a.status,
          // Never serialize raw bigint — JSON.stringify throws on BigInt.
          balanceMinor: toBigIntMinor(a.balance_minor).toString(),
        })),
        journals: journals.map((j) => ({
          id: j.id,
          reference: j.reference,
          entry_type: j.entry_type,
          currency: j.currency,
          actor_user_id: j.actor_user_id,
          description: j.description,
          reverses_entry_id: j.reverses_entry_id,
          postedAt: j.posted_at.toISOString(),
        })),
        riskAlerts: riskAlerts.map((r) => ({
          id: r.id,
          user_id: r.user_id,
          transaction_ref: r.transaction_ref,
          decision: r.decision,
          risk_score: r.risk_score,
          status: r.status,
          reasons_json: r.reasons_json,
          createdAt: r.created_at.toISOString(),
        })),
        adjustments: adjustments.map((adj) => ({
          id: adj.id,
          debit_account_id: adj.debit_account_id,
          credit_account_id: adj.credit_account_id,
          currency: adj.currency,
          amountMinor: toBigIntMinor(adj.amount_minor).toString(),
          reason: adj.reason,
          maker_user_id: adj.maker_user_id,
          checker_user_id: adj.checker_user_id,
          status: adj.status,
          createdAt: adj.created_at.toISOString(),
        })),
        auditLogs: auditLogs.map((l) => ({
          id: l.id,
          actor_user_id: l.actor_user_id,
          action: l.action,
          entity_type: l.entity_type,
          entity_id: l.entity_id,
          createdAt: l.created_at.toISOString(),
        })),
      },
    });
  } catch (error) {
    return celeWalletErrorResponse(error, "operator");
  }
}

const adminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("request_adjustment"),
    debitAccountId: z.string().min(1),
    creditAccountId: z.string().min(1),
    currency: z.string().length(3).default("GHS"),
    amountMinor: z.number().int().positive(),
    reason: z.string().min(5).max(300),
  }),
  z.object({
    action: z.literal("decide_adjustment"),
    adjustmentId: z.string().min(1),
    approve: z.boolean(),
  }),
  z.object({
    action: z.literal("resolve_risk_alert"),
    alertId: z.string().min(1),
    outcome: z.enum(["CLEARED", "CONFIRMED_BLOCK"]),
    notes: z.string().min(3).max(300),
  }),
]);

export async function POST(req: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = adminActionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message || "Invalid command action" },
      { status: 400 }
    );
  }

  const correlationId = req.headers.get("x-correlation-id") || randomUUID();

  try {
    switch (parsed.data.action) {
      case "request_adjustment": {
        const res = await requestAdminLedgerAdjustment({
          environment: "SANDBOX",
          debitAccountId: parsed.data.debitAccountId,
          creditAccountId: parsed.data.creditAccountId,
          currency: parsed.data.currency,
          amountMinor: toBigIntMinor(parsed.data.amountMinor),
          reason: parsed.data.reason,
          makerUserId: session.user.id,
          correlationId,
        });
        return NextResponse.json({ success: true, data: res }, { status: 201 });
      }
      case "decide_adjustment": {
        const res = await approveAdminLedgerAdjustment({
          environment: "SANDBOX",
          adjustmentId: parsed.data.adjustmentId,
          checkerUserId: session.user.id,
          approve: parsed.data.approve,
          correlationId,
        });
        return NextResponse.json({ success: true, data: res });
      }
      case "resolve_risk_alert": {
        const res = await resolveRiskAlert({
          alertId: parsed.data.alertId,
          reviewerUserId: session.user.id,
          outcome: parsed.data.outcome,
          notes: parsed.data.notes,
        });
        return NextResponse.json({ success: true, data: res });
      }
    }
  } catch (error) {
    return celeWalletErrorResponse(error, "operator");
  }
}
