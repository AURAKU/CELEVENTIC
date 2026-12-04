/**
 * User-facing workstation pairing / connection errors.
 *
 * Workstation authentication problems are deliberately kept in their own error family so they can never be confused
 * with NFC reader (hardware compatibility) problems, which are reported per device in the hardware list.
 *
 * Messages are written for an operator: they say what happened and what to do next. They never contain the pairing
 * code, credentials, server response bodies, stack traces or Electron IPC wrapper text.
 */

export const FRESH_PAIRING_CODE_STEPS =
  "To get a fresh code: sign in to Celeventic Admin → CeleYou Production Hub → Workstations, open the workstation, and choose “Rotate pairing code”. Codes are single-use and expire after 15 minutes.";

export type ConnectErrorCode =
  | "ALREADY_PAIRED"
  | "PAIRING_IN_PROGRESS"
  | "NOT_PAIRED"
  | "INVALID_INPUT"
  | "SERVER_URL_REJECTED"
  | "SERVER_UNREACHABLE"
  | "RATE_LIMITED"
  | "SERVER_ERROR"
  | "PAIRING_CODE_INVALID"
  | "PAIRING_CODE_EXPIRED"
  | "PAIRING_CODE_NOT_ACTIVE"
  | "WORKSTATION_UNAVAILABLE"
  | "UNEXPECTED";

type Meta = {
  message: string;
  /** The code entered cannot succeed again, so the form should be cleared (never keep a consumed/invalid code on screen). */
  clearCode: boolean;
  /** Whether the operator needs to mint a new pairing code. */
  needsFreshCode: boolean;
};

const META: Record<ConnectErrorCode, Meta> = {
  ALREADY_PAIRED: {
    message:
      "This computer is already paired and connected. No new pairing code is needed — your pairing code was NOT used. Use Reconnect if the connection looks stale.",
    clearCode: true,
    needsFreshCode: false,
  },
  PAIRING_IN_PROGRESS: {
    message: "Pairing is already in progress. Please wait for it to finish.",
    clearCode: false,
    needsFreshCode: false,
  },
  NOT_PAIRED: {
    message: "This computer is not paired yet. Enter a pairing code to connect.",
    clearCode: false,
    needsFreshCode: false,
  },
  INVALID_INPUT: {
    message: "Check the server address, workstation code and 12-character pairing code, then try again.",
    clearCode: false,
    needsFreshCode: false,
  },
  SERVER_URL_REJECTED: {
    message: "That server address is not allowed. Use the address provided by your Celeventic administrator (HTTPS).",
    clearCode: false,
    needsFreshCode: false,
  },
  SERVER_UNREACHABLE: {
    message:
      "Could not reach the Celeventic server. Check your internet connection and the server address, then try again. Your pairing code was not used.",
    clearCode: false,
    needsFreshCode: false,
  },
  RATE_LIMITED: {
    message: "Too many pairing attempts. Wait one minute before trying again.",
    clearCode: false,
    needsFreshCode: false,
  },
  SERVER_ERROR: {
    message: "The server could not complete pairing. Try again shortly; if it keeps happening, contact your administrator.",
    clearCode: false,
    needsFreshCode: false,
  },
  PAIRING_CODE_INVALID: {
    message: "That pairing code is not valid for this workstation. Check the workstation code and the 12 characters, or generate a new code.",
    clearCode: true,
    needsFreshCode: true,
  },
  PAIRING_CODE_EXPIRED: {
    message: "That pairing code has expired (codes last 15 minutes).",
    clearCode: true,
    needsFreshCode: true,
  },
  PAIRING_CODE_NOT_ACTIVE: {
    message:
      "This workstation has no active pairing code. Codes are single-use: that one was already used, replaced, or never issued. If CeleYou Connect is already paired, no action is needed.",
    clearCode: true,
    needsFreshCode: true,
  },
  WORKSTATION_UNAVAILABLE: {
    message: "That workstation is unavailable, suspended or revoked, or the workstation code is wrong. Ask an administrator to check it.",
    clearCode: true,
    needsFreshCode: false,
  },
  UNEXPECTED: {
    message: "Pairing could not be completed. Details were withheld to protect credentials; try again or contact your administrator.",
    clearCode: false,
    needsFreshCode: false,
  },
};

export class ConnectUserError extends Error {
  readonly code: ConnectErrorCode;
  readonly clearCode: boolean;
  readonly needsFreshCode: boolean;
  constructor(code: ConnectErrorCode, overrideMessage?: string) {
    super(overrideMessage ?? META[code].message);
    this.name = "ConnectUserError";
    this.code = code;
    this.clearCode = META[code].clearCode;
    this.needsFreshCode = META[code].needsFreshCode;
  }
}

/** Result returned across the IPC boundary. Plain data: no raw Error objects, so Electron cannot wrap/leak them. */
export type PairResult =
  | { ok: true; workstationCode: string; workstationName: string }
  | { ok: false; code: ConnectErrorCode; message: string; clearCode: boolean; needsFreshCode: boolean; freshCodeSteps: string | null };

export function toPairFailure(err: unknown): Extract<PairResult, { ok: false }> {
  const e = err instanceof ConnectUserError ? err : new ConnectUserError("UNEXPECTED");
  return {
    ok: false,
    code: e.code,
    message: e.message,
    clearCode: e.clearCode,
    needsFreshCode: e.needsFreshCode,
    freshCodeSteps: e.needsFreshCode ? FRESH_PAIRING_CODE_STEPS : null,
  };
}

/** Map a server pairing response onto a user-facing error. Server text is never shown verbatim. */
export function pairingErrorFromResponse(status: number, body: unknown): ConnectUserError {
  const code = body && typeof body === "object" ? (body as { code?: unknown }).code : undefined;
  if (status === 429) return new ConnectUserError("RATE_LIMITED");
  if (status === 400) return new ConnectUserError("INVALID_INPUT");
  if (status === 401 || status === 403) {
    switch (code) {
      case "PAIRING_CODE_INVALID":
        return new ConnectUserError("PAIRING_CODE_INVALID");
      case "PAIRING_CODE_EXPIRED":
        return new ConnectUserError("PAIRING_CODE_EXPIRED");
      case "PAIRING_CODE_NOT_ACTIVE":
        return new ConnectUserError("PAIRING_CODE_NOT_ACTIVE");
      default:
        // WORKSTATION_UNAUTHORIZED (unknown / suspended / revoked) or an older server that sends only text.
        return new ConnectUserError("WORKSTATION_UNAVAILABLE");
    }
  }
  return new ConnectUserError("SERVER_ERROR");
}

/** Network-level failure (DNS, refused, timeout, TLS). */
export function networkError(): ConnectUserError {
  return new ConnectUserError("SERVER_UNREACHABLE");
}

/** Turn the raw `lastError` string kept in the status snapshot into operator wording for the connection panel. */
export function describeConnectionProblem(lastError: string | null | undefined): string | null {
  if (!lastError) return null;
  if (/credentials rejected|revoked|unauthori[sz]ed/i.test(lastError)) {
    return "The server rejected this workstation's saved credentials (it may have been revoked or re-paired elsewhere). Generate a fresh pairing code and pair again.";
  }
  if (/heartbeat failed \((5\d\d)\)/i.test(lastError)) {
    return "The server reported a temporary problem. Reconnecting automatically.";
  }
  return "Connection to the server was interrupted. Reconnecting automatically; saved credentials are kept.";
}
