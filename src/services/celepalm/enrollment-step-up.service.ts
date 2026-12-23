/**
 * Step-up before CelePalm enrollment attempts.
 * Password or payment PIN may be used. Neither is stored by this helper.
 */

import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { verifyPaymentPin } from "@/services/celewallet/payment-auth.service";

export async function verifyCelePalmEnrollmentStepUp(input: {
  userId: string;
  password?: string;
  pin?: string;
}): Promise<{ ok: true; method: "password" | "pin" } | { ok: false; reason: string }> {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { passwordHash: true },
  });
  if (!user) return { ok: false, reason: "ACCOUNT_NOT_FOUND" };

  if (input.password) {
    const valid = await verifyPassword(input.password, user.passwordHash);
    return valid ? { ok: true, method: "password" } : { ok: false, reason: "STEP_UP_FAILED" };
  }

  if (input.pin) {
    try {
      const pin = await verifyPaymentPin(input.userId, input.pin);
      if (pin.verified) return { ok: true, method: "pin" };
      return { ok: false, reason: "STEP_UP_FAILED" };
    } catch {
      return { ok: false, reason: "STEP_UP_FAILED" };
    }
  }

  if (!user.passwordHash) return { ok: false, reason: "STEP_UP_FACTOR_REQUIRED" };
  return { ok: false, reason: "STEP_UP_REQUIRED" };
}
