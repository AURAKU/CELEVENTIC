import { authenticator } from "otplib";
import { prisma } from "@/lib/prisma";
import { encrypt, decrypt, hashBackupCode, verifyBackupCode } from "@/lib/encryption";
import { createAuditLog } from "@/lib/audit";
import { generateToken } from "@/lib/utils";

/**
 * Pure helper computing remaining backup codes when consuming a single code.
 * Exported for unit tests verifying single-use consumption semantics.
 */
export function matchAndRemoveBackupCode(
  storedCodes: readonly string[],
  candidateToken: string
): { matched: boolean; remainingCodes: string[] } {
  const matchedIdx = storedCodes.findIndex((stored) => verifyBackupCode(candidateToken, stored));
  if (matchedIdx === -1) {
    return { matched: false, remainingCodes: [...storedCodes] };
  }
  return {
    matched: true,
    remainingCodes: storedCodes.filter((_, idx) => idx !== matchedIdx),
  };
}

export class TwoFactorService {
  async setup(userId: string) {
    const secret = authenticator.generateSecret();
    const encryptedSecret = encrypt(secret);

    await prisma.twoFactorAuth.upsert({
      where: { userId },
      update: { secret: encryptedSecret, isEnabled: false },
      create: { userId, secret: encryptedSecret, isEnabled: false },
    });

    const user = await prisma.user.findUnique({ where: { id: userId } });
    const otpauth = authenticator.keyuri(user?.email ?? userId, "Celeventic", secret);

    return { secret, otpauth };
  }

  async enable(userId: string, token: string) {
    const record = await prisma.twoFactorAuth.findUnique({ where: { userId } });
    if (!record) throw new Error("2FA not set up");

    const secret = decrypt(record.secret);
    const valid = authenticator.verify({ token, secret });
    if (!valid) throw new Error("Invalid verification code");

    const backupCodes = Array.from({ length: 8 }, () => generateToken(8));
    const hashedBackupCodes = backupCodes.map((code) => hashBackupCode(code));

    await prisma.twoFactorAuth.update({
      where: { userId },
      data: { isEnabled: true, backupCodes: hashedBackupCodes },
    });

    // Never include plaintext or hashed backup codes in audit logs.
    await createAuditLog({ userId, action: "TWO_FACTOR_ENABLED", entity: "user", entityId: userId });
    return { backupCodes };
  }

  /**
   * Verifies a TOTP code or atomically consumes a single-use backup code.
   * Uses optimistic compare-and-swap on `updatedAt` inside a transaction so
   * concurrent requests attempting to replay the same backup code cannot both succeed.
   */
  async verify(userId: string, token: string): Promise<boolean> {
    const record = await prisma.twoFactorAuth.findUnique({ where: { userId } });
    if (!record?.isEnabled) return true;

    const secret = decrypt(record.secret);
    if (authenticator.verify({ token, secret })) return true;

    return prisma.$transaction(async (tx) => {
      const current = await tx.twoFactorAuth.findUnique({ where: { userId } });
      if (!current?.isEnabled) return false;

      const codes = Array.isArray(current.backupCodes) ? (current.backupCodes as string[]) : [];
      const { matched, remainingCodes } = matchAndRemoveBackupCode(codes, token);
      if (!matched) return false;

      const updated = await tx.twoFactorAuth.updateMany({
        where: { userId, updatedAt: current.updatedAt },
        data: { backupCodes: remainingCodes },
      });

      // If updated.count === 0, a concurrent request already mutated backupCodes — fail closed.
      if (updated.count !== 1) return false;

      return true;
    });
  }

  /**
   * Securely regenerates all 8 backup codes after verifying a fresh TOTP code
   * (never accepts a backup code to regenerate backup codes).
   */
  async regenerateBackupCodes(userId: string, totpToken: string): Promise<{ backupCodes: string[] }> {
    const record = await prisma.twoFactorAuth.findUnique({ where: { userId } });
    if (!record?.isEnabled) throw new Error("2FA is not enabled");

    const secret = decrypt(record.secret);
    if (!authenticator.verify({ token: totpToken, secret })) {
      throw new Error("Invalid verification code");
    }

    const backupCodes = Array.from({ length: 8 }, () => generateToken(8));
    const hashedBackupCodes = backupCodes.map((code) => hashBackupCode(code));

    await prisma.twoFactorAuth.update({
      where: { userId },
      data: { backupCodes: hashedBackupCodes },
    });

    await createAuditLog({
      userId,
      action: "UPDATE",
      entity: "user_two_factor",
      entityId: userId,
      details: { event: "BACKUP_CODES_REGENERATED", count: backupCodes.length },
    });

    return { backupCodes };
  }

  async disable(userId: string, token: string) {
    const valid = await this.verify(userId, token);
    if (!valid) throw new Error("Invalid verification code");

    await prisma.twoFactorAuth.update({
      where: { userId },
      data: { isEnabled: false, backupCodes: [] },
    });

    await createAuditLog({ userId, action: "TWO_FACTOR_DISABLED", entity: "user", entityId: userId });
  }
}

export const twoFactorService = new TwoFactorService();
