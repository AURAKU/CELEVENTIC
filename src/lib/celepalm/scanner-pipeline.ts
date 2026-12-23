/**
 * CelePalm Universal Scanner stages.
 * Capture, recognition, authorization, resolution, and execution stay separate.
 * Biometrics never bypass service authorization.
 */

export const CELEPALM_PIPELINE_STAGES = [
  "CAPTURE",
  "RECOGNITION",
  "AUTHORIZATION",
  "RESOLUTION",
  "EXECUTION",
] as const;

export type CelePalmPipelineStage = (typeof CELEPALM_PIPELINE_STAGES)[number];

export type CelePalmPipelineResult = {
  captureCompleted: boolean;
  recognitionMatched: false;
  authorizationGranted: false;
  resolved: false;
  executed: false;
  authorizesPayments: false;
  haltedAt: CelePalmPipelineStage;
  reason: string;
  publicOneToMany: false;
};

export function runCelePalmFailClosedPipeline(input: {
  captureAttempted: boolean;
  recognitionReason?: string;
}): CelePalmPipelineResult {
  if (!input.captureAttempted) {
    return {
      captureCompleted: false,
      recognitionMatched: false,
      authorizationGranted: false,
      resolved: false,
      executed: false,
      authorizesPayments: false,
      haltedAt: "CAPTURE",
      reason: "CAPTURE_REQUIRED",
      publicOneToMany: false,
    };
  }
  return {
    captureCompleted: true,
    recognitionMatched: false,
    authorizationGranted: false,
    resolved: false,
    executed: false,
    authorizesPayments: false,
    haltedAt: "RECOGNITION",
    reason: input.recognitionReason ?? "MATCHER_NOT_CONFIGURED",
    publicOneToMany: false,
  };
}
