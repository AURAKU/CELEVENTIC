/** Versioned API client contracts — single authoritative backend. */

export const API_VERSION = "v2" as const;

export type ApiEnvironment = "development" | "preview" | "production";

export interface ApiClientConfig {
  environment: ApiEnvironment;
  baseUrl: string;
  getAccessToken: () => Promise<string | null>;
  /** Required on financial / ticket mutations */
  defaultIdempotencyKey?: () => string;
}

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

export interface ApiErrorBody {
  error: string;
  code?: string;
  failClosed?: boolean;
}

/** Financial operations must target CeleWallet routes — never invent balances client-side. */
export const CELEWALLET_ROUTES = {
  summary: "/api/v2/celewallet/summary",
  transfer: "/api/v2/celewallet/transfer",
  pin: "/api/v2/celewallet/pin",
  recipient: "/api/v2/celewallet/recipient",
  transactions: "/api/v2/celewallet/transactions",
} as const;