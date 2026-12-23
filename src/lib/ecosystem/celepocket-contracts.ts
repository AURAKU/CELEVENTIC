/**
 * Public compatibility exports for CelePocket intelligence contracts.
 *
 * The implementation stays in `celeai-contracts.ts`. Existing imports keep
 * working. CeleAI is a legacy module name, not a separate product.
 */

export {
  CELEAI_SPECIALIZED_AGENTS as CELEPOCKET_SPECIALIZED_AGENTS,
  DEFAULT_CELEAI_SAFETY_GUARDRAIL as DEFAULT_CELEPOCKET_SAFETY_GUARDRAIL,
} from "./celeai-contracts";

export type {
  CeleAiAgentId as CelePocketAgentId,
  CeleAiAgentDescriptor as CelePocketAgentDescriptor,
  AiSafetyGuardrail as CelePocketSafetyGuardrail,
} from "./celeai-contracts";
