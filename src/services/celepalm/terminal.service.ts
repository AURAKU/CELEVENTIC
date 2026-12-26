import {
  authenticateTerminal,
  getCelePalmTerminalStore,
  registerTerminal,
  revokeTerminal,
  type CelePalmTerminalCapability,
  type CelePalmTerminalRecord,
} from "@/lib/celepalm/terminal-registry";
import { issueCelePalmChallenge } from "@/services/celepalm/lifecycle.service";
import { recordCelePalmSecurityActivity } from "@/services/celepalm/security-notify.service";

export function listOwnerTerminals(ownerUserId: string): CelePalmTerminalRecord[] {
  return getCelePalmTerminalStore()
    .read()
    .filter((t) => t.ownerUserId === ownerUserId && t.status !== "REVOKED");
}

export async function registerOwnerTerminal(input: {
  ownerUserId: string;
  label: string;
  kind: "organizer" | "merchant" | "simulator" | "unknown";
  hardwareClass: string;
  capabilities: CelePalmTerminalCapability[];
  merchantRef?: string | null;
  organizerRef?: string | null;
  eventRef?: string | null;
  firmwareVersion?: string | null;
  simulator?: boolean;
}) {
  const { terminal, oneTimeSecret } = registerTerminal({
    store: getCelePalmTerminalStore(),
    ...input,
  });
  await recordCelePalmSecurityActivity({
    userId: input.ownerUserId,
    kind: "TERMINAL_REGISTERED",
    detail: terminal.id,
    notify: true,
  });
  return {
    terminal: publicTerminalView(terminal),
    oneTimeSecret,
    honestNote:
      "RGB cameras and simulators are not payment-grade palm readers. Capabilities are discovery labels only until hardware assurance is validated.",
  };
}

export function publicTerminalView(terminal: CelePalmTerminalRecord) {
  return {
    id: terminal.id,
    label: terminal.label,
    kind: terminal.kind,
    hardwareClass: terminal.hardwareClass,
    firmwareVersion: terminal.firmwareVersion,
    capabilities: terminal.capabilities,
    status: terminal.status,
    simulator: terminal.simulator,
    paymentAuthorizationCapable: false as const,
    lastSeenAt: terminal.lastSeenAt,
    merchantRef: terminal.merchantRef,
    organizerRef: terminal.organizerRef,
    eventRef: terminal.eventRef,
  };
}

export async function authenticateRegisteredTerminal(input: {
  terminalId: string;
  secret: string;
  ownerUserId: string;
  purpose: string;
  transactionRef?: string;
}) {
  const terminal = authenticateTerminal({
    store: getCelePalmTerminalStore(),
    terminalId: input.terminalId,
    secret: input.secret,
  });
  if (!terminal || terminal.ownerUserId !== input.ownerUserId) {
    throw new Error("TERMINAL_AUTH_FAILED");
  }
  const challenge = await issueCelePalmChallenge({
    userId: input.ownerUserId,
    purpose: `terminal:${input.purpose}`,
    transactionRef: input.transactionRef,
  });
  return { terminal: publicTerminalView(terminal), challenge };
}

export async function revokeOwnerTerminal(ownerUserId: string, terminalId: string) {
  revokeTerminal(getCelePalmTerminalStore(), terminalId, ownerUserId);
  await recordCelePalmSecurityActivity({
    userId: ownerUserId,
    kind: "TERMINAL_REVOKED",
    detail: terminalId,
    notify: true,
  });
}

export function adminTerminalSummary() {
  const rows = getCelePalmTerminalStore().read();
  return {
    total: rows.length,
    active: rows.filter((r) => r.status === "ACTIVE").length,
    simulators: rows.filter((r) => r.simulator).length,
    revoked: rows.filter((r) => r.status === "REVOKED").length,
    items: rows.slice(0, 50).map((t) => publicTerminalView(t)),
  };
}