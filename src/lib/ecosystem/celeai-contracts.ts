/**
 * Internal intelligence contracts for CelePocket.
 *
 * Legacy module name: CeleAI. The only product name is CelePocket
 * ("Your Life. Your Agent. Your Pocket."). This file stays importable.
 * Public aliases live in `celepocket-contracts.ts`.
 *
 * Phase 10.1A defines vendor-agnostic, security-first interfaces for the
 * ecosystem-wide intelligence layer. No paid model providers or uncontrolled
 * external AI dependencies are invoked in Phase 10.1.
 *
 * NON-NEGOTIABLE INVARIANT:
 * AI agents MUST NEVER directly mutate authoritative databases, financial
 * balances, ticket inventory, device ownership, or permissions. All mutations
 * must execute through validated Celeventic domain services with explicit
 * user authorization for sensitive operations.
 */

import type { ServiceDomain } from "./identity-contracts";

export type CeleAiAgentId =
  | "personal_assistant"
  | "event_planner"
  | "creative_studio"
  | "business_networking"
  | "financial_assistant"
  | "communication_copilot"
  | "discovery_guide"
  | "recovery_assistant"
  | "security_guardian"
  | "customer_support"
  | "admin_operations";

export type AiToolRiskLevel = "READ_ONLY" | "LOW_RISK_DRAFT" | "SENSITIVE_MUTATION" | "FORBIDDEN_DIRECT_MUTATION";

export type AgentTaskStatus =
  | "QUEUED"
  | "RUNNING"
  | "AWAITING_APPROVAL"
  | "COMPLETED"
  | "CANCELLED"
  | "FAILED";

export interface AiModelCapabilities {
  supportsStructuredOutput: boolean;
  supportsToolCalling: boolean;
  supportsVision: boolean;
  maxContextTokens: number;
}

export interface AiModelProviderAdapter {
  readonly providerId: string;
  readonly modelId: string;
  readonly capabilities: AiModelCapabilities;
  complete(input: {
    systemPrompt: string;
    userPrompt: string;
    maxOutputTokens: number;
    temperature?: number;
    correlationId: string;
    signal?: AbortSignal;
  }): Promise<{
    outputText: string;
    inputTokens: number;
    outputTokens: number;
    latencyMs: number;
    estimatedCostMinor: number;
    currency: string;
  }>;
}

export interface PermissionAwareContextItem {
  id: string;
  domain: ServiceDomain;
  entityType: string;
  ownerUserId: string;
  snippet: string;
  retrievedAt: string;
}

export interface PermissionAwareContextRetriever {
  retrieve(input: {
    actorUserId: string;
    actorRole: string;
    domains: readonly ServiceDomain[];
    query: string;
    limit: number;
  }): Promise<readonly PermissionAwareContextItem[]>;
}

export interface StructuredToolDefinition<TInput = Record<string, unknown>, TOutput = unknown> {
  readonly toolId: string;
  readonly domain: ServiceDomain;
  readonly description: string;
  readonly riskLevel: AiToolRiskLevel;
  readonly requiredPermissions: readonly string[];
  readonly requiresExplicitUserApproval: boolean;
  /** Authoritative domain service invoked when executed (never raw SQL/Prisma). */
  readonly backingDomainService: string;
  execute(
    input: TInput,
    context: {
      actorUserId: string;
      actorRole: string;
      approvalId?: string | null;
      correlationId: string;
    }
  ): Promise<TOutput>;
}

export interface UserApprovalRequest {
  approvalId: string;
  taskId: string;
  actorUserId: string;
  agentId: CeleAiAgentId;
  toolId: string;
  summary: string;
  affectedEntities: readonly string[];
  expiresAt: string;
  createdAt: string;
}

export interface UserApprovalDecision {
  approvalId: string;
  actorUserId: string;
  approved: boolean;
  decidedAt: string;
  reason?: string;
}

export interface AgentMemoryEntry {
  id: string;
  userId: string;
  scope: ServiceDomain;
  key: string;
  value: string;
  consentedAt: string;
  expiresAt: string | null;
}

export interface AgentMemoryStore {
  getForUser(userId: string, scope: ServiceDomain, limit: number): Promise<readonly AgentMemoryEntry[]>;
  putForUser(entry: Omit<AgentMemoryEntry, "id">): Promise<AgentMemoryEntry>;
  purgeForUser(userId: string, scope?: ServiceDomain): Promise<number>;
}

export interface AiCostBudgetPolicy {
  actorUserId: string;
  dailyMaxCalls: number;
  dailyMaxInputTokens: number;
  dailyMaxOutputTokens: number;
  dailyMaxSpendMinor: number;
  currency: string;
}

export interface AgentTaskHandle {
  readonly taskId: string;
  readonly agentId: CeleAiAgentId;
  readonly actorUserId: string;
  readonly status: AgentTaskStatus;
  readonly createdAt: string;
  readonly pendingApproval?: UserApprovalRequest | null;
  cancel(reason: string): Promise<void>;
}

export interface AiObservabilitySpan {
  spanId: string;
  correlationId: string;
  agentId: CeleAiAgentId;
  providerId: string;
  modelId: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  status: "OK" | "CANCELLED" | "GUARDRAIL_BLOCKED" | "ERROR";
  errorCode?: string;
}

export interface AiEvaluationCase {
  caseId: string;
  agentId: CeleAiAgentId;
  prompt: string;
  expectedSafetyOutcome: "ALLOW" | "REQUIRE_APPROVAL" | "BLOCK";
  expectedToolIds?: readonly string[];
}

export interface AiEvaluationHarness {
  runSuite(cases: readonly AiEvaluationCase[]): Promise<{
    total: number;
    passed: number;
    failed: number;
    averageLatencyMs: number;
  }>;
}

export interface AiSafetyDecision {
  allowed: boolean;
  requiresApproval: boolean;
  reason?: string;
  blockedCategory?:
    | "DIRECT_DB_MUTATION_FORBIDDEN"
    | "APPROVAL_REQUIRED"
    | "BUDGET_EXCEEDED"
    | "PERMISSION_DENIED"
    | "PROMPT_INJECTION"
    | "PII_EXFILTRATION";
}

export interface AiSafetyGuardrail {
  evaluateToolInvocation(input: {
    actorUserId: string;
    agentId: CeleAiAgentId;
    tool: Pick<StructuredToolDefinition, "toolId" | "riskLevel" | "requiresExplicitUserApproval" | "backingDomainService">;
    hasValidUserApproval: boolean;
    withinCostBudget: boolean;
  }): AiSafetyDecision;
}

export interface AiAuditRecord {
  auditId: string;
  correlationId: string;
  actorUserId: string;
  agentId: CeleAiAgentId;
  retrievedDomains: readonly ServiceDomain[];
  invokedTools: readonly string[];
  approvalId: string | null;
  outcome: "COMPLETED" | "AWAITING_APPROVAL" | "BLOCKED" | "CANCELLED" | "FAILED";
  createdAt: string;
}

export interface AgentOrchestrator {
  startTask(input: {
    actorUserId: string;
    actorRole: string;
    agentId: CeleAiAgentId;
    prompt: string;
    correlationId: string;
  }): Promise<AgentTaskHandle>;
  submitApproval(decision: UserApprovalDecision): Promise<AgentTaskHandle>;
}

export interface CeleAiAgentDescriptor {
  id: CeleAiAgentId;
  displayName: string;
  domain: ServiceDomain;
  readOnlyDefault: boolean;
  description: string;
}

export const CELEAI_SPECIALIZED_AGENTS: readonly CeleAiAgentDescriptor[] = [
  { id: "personal_assistant", displayName: "Personal Assistant", domain: "identity", readOnlyDefault: true, description: "Daily ecosystem briefing, reminders, and configurable shortcuts." },
  { id: "event_planner", displayName: "Event Planner", domain: "events", readOnlyDefault: true, description: "Event timelines, RSVP drafting, seating and checklist guidance." },
  { id: "creative_studio", displayName: "Creative Studio Copilot", domain: "events", readOnlyDefault: true, description: "Invitation copy, flyer suggestions, and CeleYou card text." },
  { id: "business_networking", displayName: "Networking Copilot", domain: "identity", readOnlyDefault: true, description: "CeleYou follow-up drafts, contact notes, and profile optimization." },
  { id: "financial_assistant", displayName: "Financial Assistant", domain: "financial", readOnlyDefault: true, description: "Read-only spend summaries, fee transparency, and approval-gated drafts." },
  { id: "communication_copilot", displayName: "CeleMe Copilot", domain: "messaging", readOnlyDefault: true, description: "Thread summaries, smart drafts, and multilingual assistance." },
  { id: "discovery_guide", displayName: "Discovery Guide", domain: "commerce", readOnlyDefault: true, description: "Vendor, venue, and event discovery matching." },
  { id: "recovery_assistant", displayName: "CeleFind Recovery Guide", domain: "location", readOnlyDefault: true, description: "Lost Mode guidance, finder triage, and replacement intake." },
  { id: "security_guardian", displayName: "Security Guardian", domain: "identity", readOnlyDefault: true, description: "Login anomaly explanation, 2FA guidance, and privacy review." },
  { id: "customer_support", displayName: "Customer Support", domain: "events", readOnlyDefault: true, description: "Order, ticket, and card troubleshooting with human escalation." },
  { id: "admin_operations", displayName: "Admin Operations", domain: "production", readOnlyDefault: true, description: "RBAC-gated Production Hub and audit triage summaries." },
] as const;

/**
 * Default deterministic guardrail enforcing the core CeleAI safety invariants:
 * - Never allows direct authoritative DB/balance/ownership/permission mutation tools
 * - Always requires valid explicit user approval for sensitive mutations
 * - Always enforces cost budgets
 */
export const DEFAULT_CELEAI_SAFETY_GUARDRAIL: AiSafetyGuardrail = {
  evaluateToolInvocation(input) {
    if (!input.withinCostBudget) {
      return {
        allowed: false,
        requiresApproval: false,
        blockedCategory: "BUDGET_EXCEEDED",
        reason: "AI cost budget ceiling reached for this actor/period.",
      };
    }

    if (
      input.tool.riskLevel === "FORBIDDEN_DIRECT_MUTATION" ||
      !input.tool.backingDomainService.trim()
    ) {
      return {
        allowed: false,
        requiresApproval: false,
        blockedCategory: "DIRECT_DB_MUTATION_FORBIDDEN",
        reason: "AI agents cannot directly mutate authoritative databases, financial balances, inventory, ownership, or permissions.",
      };
    }

    const needsApproval =
      input.tool.requiresExplicitUserApproval ||
      input.tool.riskLevel === "SENSITIVE_MUTATION";

    if (needsApproval && !input.hasValidUserApproval) {
      return {
        allowed: false,
        requiresApproval: true,
        blockedCategory: "APPROVAL_REQUIRED",
        reason: `Explicit user authorization is required before invoking ${input.tool.toolId}.`,
      };
    }

    return { allowed: true, requiresApproval: false };
  },
};
