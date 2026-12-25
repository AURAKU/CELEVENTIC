export type PaystackKeyMode = "test" | "live";

export function paystackKeyMode(key: string | null | undefined): PaystackKeyMode | null {
  const value = key?.trim() ?? "";
  if (/^pk_live_|^sk_live_/i.test(value)) return "live";
  if (/^pk_test_|^sk_test_/i.test(value)) return "test";
  return null;
}

export function assertPaystackKeyShapes(publicKey?: string | null, secret?: string | null): void {
  if (publicKey && !/^pk_(test|live)_/i.test(publicKey.trim())) {
    throw new Error("Paystack public key should start with pk_test_ or pk_live_");
  }
  if (secret && !/^sk_(test|live)_/i.test(secret.trim())) {
    throw new Error("Paystack secret key should start with sk_test_ or sk_live_");
  }
  const publicMode = publicKey ? paystackKeyMode(publicKey) : null;
  const secretMode = secret ? paystackKeyMode(secret) : null;
  if (publicMode && secretMode && publicMode !== secretMode) {
    throw new Error("Paystack public and secret keys must both be test or both be live");
  }
}

export function describePaystackMode(publicKey?: string | null, secret?: string | null): string {
  const mode = paystackKeyMode(secret) ?? paystackKeyMode(publicKey);
  if (mode === "live") return "live";
  if (mode === "test") return "test";
  return "unknown";
}
