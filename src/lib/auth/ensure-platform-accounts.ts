import { PrismaClient, UserRole, UserStatus } from "@prisma/client";
import { hashPassword } from "@/lib/auth/password";

export const PLATFORM_ACCOUNTS = [
  { email: "admin@celeventic.com", password: "Admin@123", name: "Super Admin", role: UserRole.SUPER_ADMIN },
  { email: "organizer@celeventic.com", password: "Organizer@123", name: "Demo Organizer", role: UserRole.ORGANIZER },
  { email: "vendor@celeventic.com", password: "Vendor@123", name: "Demo Vendor", role: UserRole.VENDOR },
] as const;

export interface EnsurePlatformAccountsResult {
  email: string;
  role: UserRole;
  created: boolean;
  passwordReset: boolean;
}

/**
 * Production must never rewrite an existing platform password hash.
 * Local/dev may reset only when FORCE_RESET_ADMIN_PASSWORD=true.
 */
export function productionPlatformPasswordResetForbidden(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  return env.NODE_ENV === "production" && env.FORCE_RESET_ADMIN_PASSWORD === "true";
}

export function platformPasswordResetAllowed(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  if (env.NODE_ENV === "production") return false;
  return env.FORCE_RESET_ADMIN_PASSWORD === "true";
}

/**
 * Ensures platform demo/admin accounts exist with correct roles.
 * Existing password hashes are preserved in production even if a reset flag is set.
 * Password is set only when the account is new, has no password, or a non-production
 * FORCE_RESET_ADMIN_PASSWORD=true reset is explicitly requested.
 */
export async function ensurePlatformAccounts(
  prisma: PrismaClient
): Promise<EnsurePlatformAccountsResult[]> {
  if (productionPlatformPasswordResetForbidden()) {
    throw new Error(
      "FORCE_RESET_ADMIN_PASSWORD is refused in production. Existing password hashes must be preserved."
    );
  }

  const forceReset = platformPasswordResetAllowed();
  const results: EnsurePlatformAccountsResult[] = [];

  for (const account of PLATFORM_ACCOUNTS) {
    const email = account.email.toLowerCase();
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });

    const shouldSetPassword = !existing || !existing.passwordHash || forceReset;
    const passwordHash = shouldSetPassword ? await hashPassword(account.password) : existing!.passwordHash!;

    const user = await prisma.user.upsert({
      where: { email },
      update: {
        role: account.role,
        status: UserStatus.ACTIVE,
        isVerified: true,
        emailVerified: new Date(),
        // Demo platform accounts skip onboarding gates for local/prod smoke access
        onboardingCompletedAt: new Date(),
        ...(shouldSetPassword ? { passwordHash } : {}),
      },
      create: {
        email,
        name: account.name,
        passwordHash,
        role: account.role,
        status: UserStatus.ACTIVE,
        isVerified: true,
        emailVerified: new Date(),
        onboardingCompletedAt: new Date(),
      },
    });

    results.push({
      email: user.email ?? email,
      role: user.role,
      created: !existing,
      passwordReset: shouldSetPassword,
    });
  }

  return results;
}
