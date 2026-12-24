export type PaystackKeyMode = "live" | "test" | "unknown";

export function paystackSecretMode(secret: string | null | undefined): PaystackKeyMode {
  const value = secret?.trim() ?? "";
  if (value.startsWith("sk_live_")) return "live";
  if (value.startsWith("sk_test_")) return "test";
  return "unknown";
}

export function paystackPublicMode(publicKey: string | null | undefined): PaystackKeyMode {
  const value = publicKey?.trim() ?? "";
  if (value.startsWith("pk_live_")) return "live";
  if (value.startsWith("pk_test_")) return "test";
  return "unknown";
}

export function paystackKeyPairIssue(secret: string, publicKey: string | null | undefined): string | null {
  const secretMode = paystackSecretMode(secret);
  const publicMode = paystackPublicMode(publicKey);
  if (secretMode === "unknown") return "Secret key must start with sk_test_ or sk_live_.";
  if (publicKey && publicMode === "unknown") return "Public key must start with pk_test_ or pk_live_.";
  if (publicKey && secretMode !== publicMode) {
    return "Public key environment does not match the secret key. Use both live or both test.";
  }
  return null;
}

/**
 * Authenticate the secret against Paystack. Uses /balance so a public-key
 * prefix cannot be reported as verified. Response amounts are discarded.
 */
export async function authenticatePaystackSecret(
  secret: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; httpStatus: number }> {
  const res = await fetchImpl("https://api.paystack.co/balance", {
    method: "GET",
    headers: { Authorization: `Bearer ${secret}`, Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  return { ok: res.ok, httpStatus: res.status };
}

export function paystackAuthenticationMessage(input: {
  ok: boolean;
  httpStatus: number;
  mode: PaystackKeyMode;
  decryptOk: boolean;
  liveCheckoutRefusal?: string | null;
}): string {
  if (!input.decryptOk) {
    return "Stored Paystack secret cannot be decrypted on this host.";
  }
  if (!input.ok) {
    if (input.httpStatus === 401 || input.httpStatus === 403) {
      return "Paystack rejected the secret key.";
    }
    return `Paystack authentication failed (HTTP ${input.httpStatus}).`;
  }
  const authenticated =
    input.mode === "live"
      ? "Paystack secret authenticated in live mode."
      : input.mode === "test"
        ? "Paystack secret authenticated in test mode."
        : "Paystack secret authenticated.";
  if (input.mode === "live" && input.liveCheckoutRefusal) {
    return `${authenticated} Live checkout is blocked on this host. ${input.liveCheckoutRefusal}`;
  }
  return authenticated;
}
