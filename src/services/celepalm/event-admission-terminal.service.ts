/**
 * EventOS admission through registered terminals.
 * Staff responses never include biometric samples or palm descriptors.
 */

import { admitByPass } from "@/services/admission/guest-pass.service";
import {
  authenticateTerminal,
  getCelePalmTerminalStore,
} from "@/lib/celepalm/terminal-registry";
import { recordCelePalmSecurityActivity } from "@/services/celepalm/security-notify.service";

export async function attemptTerminalEventAdmission(input: {
  terminalId: string;
  terminalSecret: string;
  operatorUserId: string;
  eventId: string;
  passToken?: string;
  legacyToken?: string;
  code?: string;
  dryRun?: boolean;
}) {
  const terminal = authenticateTerminal({
    store: getCelePalmTerminalStore(),
    terminalId: input.terminalId,
    secret: input.terminalSecret,
  });
  if (!terminal) {
    return {
      admitted: false,
      reason: "TERMINAL_AUTH_FAILED",
      biometricRevealedToStaff: false as const,
      capabilityLabel: "TERMINAL_UNAUTHORIZED",
      fallback: ["QR", "NFC", "MANUAL_CODE"] as const,
    };
  }
  if (!terminal.capabilities.includes("EVENT_ADMISSION")) {
    return {
      admitted: false,
      reason: "TERMINAL_CAPABILITY_MISSING",
      biometricRevealedToStaff: false as const,
      capabilityLabel: "EVENT_ADMISSION_NOT_ENABLED",
      fallback: ["QR", "NFC"] as const,
    };
  }
  if (terminal.eventRef && terminal.eventRef !== input.eventId) {
    return {
      admitted: false,
      reason: "EVENT_BINDING_MISMATCH",
      biometricRevealedToStaff: false as const,
      capabilityLabel: "TERMINAL_EVENT_MISMATCH",
      fallback: ["QR", "NFC"] as const,
    };
  }

  const palmBiometricUsed = false;
  const result = await admitByPass({
    eventId: input.eventId,
    scannerUserId: input.operatorUserId,
    token: input.passToken,
    legacyToken: input.legacyToken,
    code: input.code,
    dryRun: input.dryRun,
  });

  const admitted =
    result.decision.outcome === "ADMIT" ||
    result.decision.outcome === "PARTIAL_ADMIT" ||
    result.decision.outcome === "RE_ENTRY";

  await recordCelePalmSecurityActivity({
    userId: input.operatorUserId,
    kind: "TERMINAL_ADMISSION_SCAN",
    detail: `${input.eventId}:${result.decision.reason}`,
    notify: false,
  });

  return {
    admitted,
    decision: result.decision.reason,
    outcome: result.decision.outcome,
    message: result.decision.message,
    eventTitle: result.eventTitle,
    party: result.party,
    seating: result.seating,
    biometricRevealedToStaff: false as const,
    palmBiometricUsed,
    capabilityLabel: palmBiometricUsed ? "HARDWARE_PALM_NOT_SHIPPED" : "QR_NFC_ENTITLEMENT_SCAN",
    honestNote:
      "Dedicated palm-vein admission is not authorized. This path validates ticket/QR entitlement at a registered terminal without exposing biometrics to staff.",
    fallback: ["QR", "NFC"] as const,
    authorizesPayments: false as const,
  };
}