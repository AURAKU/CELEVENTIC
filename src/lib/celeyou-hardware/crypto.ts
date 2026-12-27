import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function randomToken(bytes = 24): string {
  return randomBytes(bytes).toString("base64url");
}

export function hashSecret(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function secretsMatch(plain: string, hash: string): boolean {
  const left = Buffer.from(hashSecret(plain), "hex");
  const right = Buffer.from(hash, "hex");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function publicOrderReference(): string {
  return `CYH-${randomBytes(4).toString("hex").toUpperCase()}`;
}
