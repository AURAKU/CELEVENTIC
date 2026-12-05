export const PRODUCTION_ERROR_CODES = [
  "DEVICE_NOT_FOUND",
  "DEVICE_DISCONNECTED",
  "DEVICE_UNSUPPORTED",
  "DEVICE_READ_ONLY",
  "DRIVER_REQUIRED",
  "SDK_REQUIRED",
  "PERMISSION_DENIED",
  "WORKSTATION_UNAUTHORIZED",
  "PAIRING_CODE_INVALID",
  "PAIRING_CODE_EXPIRED",
  "PAIRING_CODE_NOT_ACTIVE",
  "WORKSTATION_OFFLINE",
  "CARD_NOT_PRESENT",
  "CARD_REMOVED",
  "CARD_UNSUPPORTED",
  "CARD_LOCKED",
  "CARD_PASSWORD_PROTECTED",
  "CARD_MEMORY_INSUFFICIENT",
  "CARD_ALREADY_ASSIGNED",
  "CARD_CONTENT_CONFLICT",
  "NDEF_READ_FAILED",
  "NDEF_WRITE_FAILED",
  "NDEF_VERIFICATION_FAILED",
  "WRITE_OUTCOME_UNKNOWN",
  "DESTINATION_INVALID",
  "DESTINATION_UNAVAILABLE",
  "PRODUCTION_JOB_CONFLICT",
  "INVENTORY_UNAVAILABLE",
  "OPERATION_TIMEOUT",
  "NETWORK_INTERRUPTED",
  "RECONCILIATION_REQUIRED",
] as const;

export type ProductionErrorCode = (typeof PRODUCTION_ERROR_CODES)[number];

export type ProductionErrorMeta = {
  code: ProductionErrorCode;
  httpStatus: number;
  message: string;
  recoveryGuidance: string;
  retryEligible: boolean;
};

export const PRODUCTION_ERROR_CATALOG: Record<ProductionErrorCode, ProductionErrorMeta> = {
  DEVICE_NOT_FOUND: {
    code: "DEVICE_NOT_FOUND",
    httpStatus: 404,
    message: "No compatible NFC reader or writer was found on this workstation.",
    recoveryGuidance: "Connect a supported USB NFC reader, confirm CeleYou Connect is running, and run device discovery.",
    retryEligible: true,
  },
  DEVICE_DISCONNECTED: {
    code: "DEVICE_DISCONNECTED",
    httpStatus: 503,
    message: "The NFC reader disconnected before the operation finished.",
    recoveryGuidance: "Reconnect the USB cable securely, inspect the physical card before retrying, and check USB power settings.",
    retryEligible: false,
  },
  DEVICE_UNSUPPORTED: {
    code: "DEVICE_UNSUPPORTED",
    httpStatus: 422,
    message: "This connected hardware is unsupported for NFC NDEF production operations.",
    recoveryGuidance: "Use a verified 13.56 MHz PC/SC NFC reader/writer or switch to Manual Encoding Fallback.",
    retryEligible: false,
  },
  DEVICE_READ_ONLY: {
    code: "DEVICE_READ_ONLY",
    httpStatus: 422,
    message: "This hardware is read-only or keyboard-emulation only and cannot write NFC tags.",
    recoveryGuidance: "Use this reader only for UID reading/verification or connect a bidirectional NDEF writer.",
    retryEligible: false,
  },
  DRIVER_REQUIRED: {
    code: "DRIVER_REQUIRED",
    httpStatus: 424,
    message: "Operating system or CCID/WinUSB drivers are required before this reader can communicate.",
    recoveryGuidance: "Open Device Diagnostics to follow OS driver installation instructions and restart CeleYou Connect.",
    retryEligible: true,
  },
  SDK_REQUIRED: {
    code: "SDK_REQUIRED",
    httpStatus: 424,
    message: "This device requires a proprietary manufacturer SDK plugin that is not installed.",
    recoveryGuidance: "Install the verified manufacturer SDK adapter plugin or use a standard PC/SC reader.",
    retryEligible: false,
  },
  PERMISSION_DENIED: {
    code: "PERMISSION_DENIED",
    httpStatus: 403,
    message: "Your administrator role does not have permission to execute this manufacturing action.",
    recoveryGuidance: "Request the required production permission from a Super Admin or Production Manager.",
    retryEligible: false,
  },
  WORKSTATION_UNAUTHORIZED: {
    code: "WORKSTATION_UNAUTHORIZED",
    httpStatus: 401,
    message: "This workstation is unpaired, suspended, or its credentials have been revoked.",
    recoveryGuidance: "Generate a new workstation pairing code in Admin and re-pair CeleYou Connect.",
    retryEligible: false,
  },
  PAIRING_CODE_INVALID: {
    code: "PAIRING_CODE_INVALID",
    httpStatus: 401,
    message: "Invalid workstation pairing code.",
    recoveryGuidance: "Check the 12-character code and the workstation code, or generate a new pairing code in Admin.",
    retryEligible: true,
  },
  PAIRING_CODE_EXPIRED: {
    code: "PAIRING_CODE_EXPIRED",
    httpStatus: 401,
    message: "Pairing code has expired; ask an administrator to generate a new code.",
    recoveryGuidance: "Generate a new single-use pairing code in Admin (codes expire after 15 minutes).",
    retryEligible: false,
  },
  PAIRING_CODE_NOT_ACTIVE: {
    code: "PAIRING_CODE_NOT_ACTIVE",
    httpStatus: 401,
    message: "This workstation has no active pairing code. A code is single-use: it was already used, replaced or never issued.",
    recoveryGuidance: "If CeleYou Connect is already paired, no action is needed. Otherwise generate a new pairing code in Admin.",
    retryEligible: false,
  },
  WORKSTATION_OFFLINE: {
    code: "WORKSTATION_OFFLINE",
    httpStatus: 503,
    message: "The paired workstation is currently offline or has not checked in recently.",
    recoveryGuidance: "Launch CeleYou Connect on the workstation and confirm an active green connection heartbeat.",
    retryEligible: true,
  },
  CARD_NOT_PRESENT: {
    code: "CARD_NOT_PRESENT",
    httpStatus: 409,
    message: "No physical NFC card or tag was detected on the reader antenna.",
    recoveryGuidance: "Place a single physical card flat on the reader antenna and hold steady until detected.",
    retryEligible: true,
  },
  CARD_REMOVED: {
    code: "CARD_REMOVED",
    httpStatus: 409,
    message: "The physical card was removed from the reader before the operation completed.",
    recoveryGuidance: "Place the same card back on the reader and run Read & Inspect before attempting any write.",
    retryEligible: false,
  },
  CARD_UNSUPPORTED: {
    code: "CARD_UNSUPPORTED",
    httpStatus: 422,
    message: "The detected chip or RFID tag does not support standard smartphone-readable NDEF encoding.",
    recoveryGuidance: "Use an NTAG213/215/216 or supported NFC Forum Type 2/Type 4 tag.",
    retryEligible: false,
  },
  CARD_LOCKED: {
    code: "CARD_LOCKED",
    httpStatus: 409,
    message: "This physical card is permanently locked or write-protected.",
    recoveryGuidance: "Locked tags cannot be rewritten. Read its destination or replace with a blank writable card.",
    retryEligible: false,
  },
  CARD_PASSWORD_PROTECTED: {
    code: "CARD_PASSWORD_PROTECTED",
    httpStatus: 409,
    message: "This physical card has hardware password or authentication protection enabled.",
    recoveryGuidance: "Do not attempt brute-force writes. Set aside this stock and use an unprotected blank card.",
    retryEligible: false,
  },
  CARD_MEMORY_INSUFFICIENT: {
    code: "CARD_MEMORY_INSUFFICIENT",
    httpStatus: 422,
    message: "The detected chip memory capacity is smaller than the required NDEF payload.",
    recoveryGuidance: "Use a tag with higher usable NDEF capacity (such as NTAG213/215/216).",
    retryEligible: false,
  },
  CARD_ALREADY_ASSIGNED: {
    code: "CARD_ALREADY_ASSIGNED",
    httpStatus: 409,
    message: "This physical card or tag is already assigned to a registered CeleYou product.",
    recoveryGuidance: "Inspect the registry record first. Use Controlled Rewrite only with explicit authorization.",
    retryEligible: false,
  },
  CARD_CONTENT_CONFLICT: {
    code: "CARD_CONTENT_CONFLICT",
    httpStatus: 409,
    message: "The physical card contains unexpected existing NDEF records that do not match this job.",
    recoveryGuidance: "Read existing NDEF content and confirm whether Controlled Rewrite or Format is appropriate.",
    retryEligible: false,
  },
  NDEF_READ_FAILED: {
    code: "NDEF_READ_FAILED",
    httpStatus: 502,
    message: "Failed to read NDEF data blocks from the physical card.",
    recoveryGuidance: "Re-seat the card on the antenna and retry Read Card. Quarantine stock if repeated errors occur.",
    retryEligible: true,
  },
  NDEF_WRITE_FAILED: {
    code: "NDEF_WRITE_FAILED",
    httpStatus: 502,
    message: "The hardware reported a failure while writing the NDEF URI payload.",
    recoveryGuidance: "Inspect the card immediately via Read Card before retrying or marking stock defective.",
    retryEligible: false,
  },
  NDEF_VERIFICATION_FAILED: {
    code: "NDEF_VERIFICATION_FAILED",
    httpStatus: 422,
    message: "Readback verification failed because the card payload did not match the authorized CeleYou URL.",
    recoveryGuidance: "Do not mark as produced. Re-inspect the tag or quarantine the physical card.",
    retryEligible: false,
  },
  WRITE_OUTCOME_UNKNOWN: {
    code: "WRITE_OUTCOME_UNKNOWN",
    httpStatus: 409,
    message: "The operation was interrupted mid-flight and the physical tag state is unknown.",
    recoveryGuidance: "Automatic retry is blocked. Place the tag on the reader and perform Readback Reconciliation.",
    retryEligible: false,
  },
  DESTINATION_INVALID: {
    code: "DESTINATION_INVALID",
    httpStatus: 400,
    message: "The requested NFC destination URL is invalid or outside approved Celeventic domains.",
    recoveryGuidance: "Generate the canonical https://www.celeventic.com/n/{publicToken} URL from the Production Hub.",
    retryEligible: false,
  },
  DESTINATION_UNAVAILABLE: {
    code: "DESTINATION_UNAVAILABLE",
    httpStatus: 409,
    message: "The target digital card or physical NFC token is deleted, revoked, or unavailable.",
    recoveryGuidance: "Verify the customer's digital card status or issue a fresh physical card token.",
    retryEligible: false,
  },
  PRODUCTION_JOB_CONFLICT: {
    code: "PRODUCTION_JOB_CONFLICT",
    httpStatus: 409,
    message: "This production job or card is currently claimed or locked by another workstation or operator.",
    recoveryGuidance: "Refresh the production queue and select another queued item or release stale leases.",
    retryEligible: false,
  },
  INVENTORY_UNAVAILABLE: {
    code: "INVENTORY_UNAVAILABLE",
    httpStatus: 409,
    message: "Insufficient physical stock is available in the selected inventory lot or SKU.",
    recoveryGuidance: "Receive stock or select an active inventory lot with available units before reserving.",
    retryEligible: false,
  },
  OPERATION_TIMEOUT: {
    code: "OPERATION_TIMEOUT",
    httpStatus: 504,
    message: "The hardware or workstation command timed out before returning a verified response.",
    recoveryGuidance: "Inspect the physical card state to confirm whether any write occurred before retrying.",
    retryEligible: false,
  },
  NETWORK_INTERRUPTED: {
    code: "NETWORK_INTERRUPTED",
    httpStatus: 503,
    message: "Network connectivity between the workstation and Celeventic Production Hub was interrupted.",
    recoveryGuidance: "Wait for CeleYou Connect to reconnect and reconcile pending operation results.",
    retryEligible: true,
  },
  RECONCILIATION_REQUIRED: {
    code: "RECONCILIATION_REQUIRED",
    httpStatus: 409,
    message: "This operation requires explicit readback reconciliation before the job can proceed.",
    recoveryGuidance: "Read the physical card to verify whether the expected URL was written, then submit reconciliation.",
    retryEligible: false,
  },
};

export class ProductionHubError extends Error {
  readonly code: ProductionErrorCode;
  readonly httpStatus: number;
  readonly recoveryGuidance: string;
  readonly retryEligible: boolean;
  readonly operationRef?: string;

  constructor(
    code: ProductionErrorCode,
    overrideMessage?: string,
    options?: { operationRef?: string; httpStatus?: number; recoveryGuidance?: string }
  ) {
    const meta = PRODUCTION_ERROR_CATALOG[code];
    super(overrideMessage || meta.message);
    this.name = "ProductionHubError";
    this.code = code;
    this.httpStatus = options?.httpStatus ?? meta.httpStatus;
    this.recoveryGuidance = options?.recoveryGuidance ?? meta.recoveryGuidance;
    this.retryEligible = meta.retryEligible;
    this.operationRef = options?.operationRef;
  }
}

export function getProductionErrorMeta(code: ProductionErrorCode): ProductionErrorMeta {
  return PRODUCTION_ERROR_CATALOG[code];
}

export function toProductionErrorPayload(
  err: unknown,
  correlationId?: string
): {
  status: number;
  body: {
    error: string;
    code: ProductionErrorCode | "INTERNAL_ERROR";
    recoveryGuidance: string;
    retryEligible: boolean;
    operationRef?: string;
    correlationId?: string;
  };
} {
  if (err instanceof ProductionHubError) {
    return {
      status: err.httpStatus,
      body: {
        error: err.message,
        code: err.code,
        recoveryGuidance: err.recoveryGuidance,
        retryEligible: err.retryEligible,
        ...(err.operationRef ? { operationRef: err.operationRef } : {}),
        ...(correlationId ? { correlationId } : {}),
      },
    };
  }
  return {
    status: 500,
    body: {
      error: "An unexpected production system error occurred.",
      code: "INTERNAL_ERROR",
      recoveryGuidance: "Check server diagnostics with the correlation ID before retrying.",
      retryEligible: false,
      ...(correlationId ? { correlationId } : {}),
    },
  };
}

const SENSITIVE_KEY_PATTERN = /(secret|token|password|authorization|cookie|credential|signature|key|hash|apikey)/i;

export function redactSensitiveDiagnosticData<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    return value
      .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
      .replace(/(pairing|ws|cmd|sk)_[A-Za-z0-9_-]{8,}/gi, "[REDACTED_TOKEN]") as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveDiagnosticData(item)) as unknown as T;
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactSensitiveDiagnosticData(v);
      }
    }
    return out as T;
  }
  return value;
}
