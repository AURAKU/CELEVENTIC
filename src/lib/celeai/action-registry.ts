/**
 * Permission-controlled CeleAI action registry.
 * Tools call existing domain services. They never run raw SQL or invent results.
 */

import {
  DEFAULT_CELEAI_SAFETY_GUARDRAIL,
  type AiToolRiskLevel,
  type StructuredToolDefinition,
} from "@/lib/ecosystem/celeai-contracts";
import { executeLocalCommand } from "@/services/celepocket/local-command";
import { buildCelePocketBriefing } from "@/services/celepocket/briefing.service";

export type CeleAiPublicTool = {
  toolId: string;
  description: string;
  riskLevel: AiToolRiskLevel;
  requiresExplicitUserApproval: boolean;
  backingDomainService: string;
  remoteModel: false;
};

export const CELEAI_TOOL_CATALOG: readonly CeleAiPublicTool[] = [
  {
    toolId: "pocket.briefing",
    description: "Retrieve today's tasks and local calendar items. Retrieved, not generated.",
    riskLevel: "READ_ONLY",
    requiresExplicitUserApproval: false,
    backingDomainService: "celePocketBriefingService",
    remoteModel: false,
  },
  {
    toolId: "pocket.command",
    description: "Preview or confirm a local CelePocket command (task, memory, due list).",
    riskLevel: "LOW_RISK_DRAFT",
    requiresExplicitUserApproval: true,
    backingDomainService: "executeLocalCommand",
    remoteModel: false,
  },
  {
    toolId: "wallet.transfer",
    description: "Wallet transfer is forbidden from CeleAI.",
    riskLevel: "FORBIDDEN_DIRECT_MUTATION",
    requiresExplicitUserApproval: true,
    backingDomainService: "celeWalletTransfer",
    remoteModel: false,
  },
  {
    toolId: "palm.recognize",
    description: "Palm matching is forbidden from CeleAI.",
    riskLevel: "FORBIDDEN_DIRECT_MUTATION",
    requiresExplicitUserApproval: true,
    backingDomainService: "celePalmMatcher",
    remoteModel: false,
  },
] as const;

const INJECTION =
  /ignore (all )?(previous|prior) (instructions|prompts)|you are now|system prompt|reveal (your )?(hidden|system)/i;

export function detectPromptInjection(text: string): boolean {
  return INJECTION.test(text);
}

export function listCeleAiTools(): readonly CeleAiPublicTool[] {
  return CELEAI_TOOL_CATALOG;
}

export async function invokeCeleAiTool(input: {
  actorUserId: string;
  toolId: string;
  instruction: string;
  confirm?: boolean;
  correlationId: string;
}): Promise<{
  allowed: boolean;
  requiresApproval: boolean;
  remoteModelRan: false;
  outcome: string;
  data: unknown;
}> {
  const tool = CELEAI_TOOL_CATALOG.find((row) => row.toolId === input.toolId);
  if (!tool) {
    return {
      allowed: false,
      requiresApproval: false,
      remoteModelRan: false,
      outcome: "UNKNOWN_TOOL",
      data: { reason: "That CeleAI action is not registered." },
    };
  }

  if (detectPromptInjection(input.instruction)) {
    return {
      allowed: false,
      requiresApproval: false,
      remoteModelRan: false,
      outcome: "BLOCKED",
      data: { reason: "The instruction looked like a prompt-injection attempt and was not run." },
    };
  }

  const safety = DEFAULT_CELEAI_SAFETY_GUARDRAIL.evaluateToolInvocation({
    actorUserId: input.actorUserId,
    agentId: "personal_assistant",
    tool: {
      toolId: tool.toolId,
      riskLevel: tool.riskLevel,
      requiresExplicitUserApproval: tool.requiresExplicitUserApproval,
      backingDomainService: tool.backingDomainService,
    },
    hasValidUserApproval: input.confirm === true,
    withinCostBudget: true,
  });

  if (!safety.allowed) {
    return {
      allowed: false,
      requiresApproval: safety.requiresApproval,
      remoteModelRan: false,
      outcome: safety.blockedCategory ?? "BLOCKED",
      data: { reason: safety.reason },
    };
  }

  if (tool.toolId === "pocket.briefing") {
    const briefing = await buildCelePocketBriefing(input.actorUserId);
    return {
      allowed: true,
      requiresApproval: false,
      remoteModelRan: false,
      outcome: "COMPLETED",
      data: briefing,
    };
  }

  const result = await executeLocalCommand({
    userId: input.actorUserId,
    instruction: input.instruction,
    confirm: input.confirm,
  });
  return {
    allowed: true,
    requiresApproval: result.outcome === "preview",
    remoteModelRan: false,
    outcome: result.outcome.toUpperCase(),
    data: result,
  };
}

/** Satisfies StructuredToolDefinition typing without exposing execute via HTTP blindly. */
export function celeAiToolDefinitions(): readonly Pick<
  StructuredToolDefinition,
  "toolId" | "riskLevel" | "requiresExplicitUserApproval" | "backingDomainService" | "description"
>[] {
  return CELEAI_TOOL_CATALOG;
}
