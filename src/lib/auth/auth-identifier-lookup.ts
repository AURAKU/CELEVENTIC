import { prisma } from "@/lib/prisma";
import {
  analyzePhoneIdentity,
  classifyAuthIdentifier,
  classifyIdentityMatchCount,
  distinctUsersById,
  normalizeAuthEmail,
  type PhoneIdentityOptions,
} from "@/lib/auth/phone-identity";

const USER_LOOKUP_SELECT = {
  id: true,
  email: true,
  phone: true,
  name: true,
  avatarUrl: true,
  role: true,
  status: true,
  passwordHash: true,
  isVerified: true,
  emailVerified: true,
} as const;

export type AuthLookupUser = {
  id: string;
  email: string | null;
  phone: string | null;
  name: string;
  avatarUrl: string | null;
  role: import("@prisma/client").UserRole;
  status: import("@prisma/client").UserStatus;
  passwordHash: string | null;
  isVerified: boolean;
  emailVerified: Date | null;
};

export type AuthIdentifierLookupResult =
  | { kind: "empty" }
  | { kind: "none"; identifierType: "email" | "phone" }
  | { kind: "ambiguous"; identifierType: "email" | "phone" }
  | { kind: "unique"; identifierType: "email" | "phone"; user: AuthLookupUser };

export async function findUsersByPhoneCandidates(
  phone: string,
  options?: PhoneIdentityOptions & { excludeUserId?: string }
): Promise<AuthLookupUser[]> {
  const analysis = analyzePhoneIdentity(phone, options);
  const candidates = analysis?.candidates ?? [];
  if (candidates.length === 0) return [];

  const rows = await prisma.user.findMany({
    where: {
      phone: { in: candidates },
      ...(options?.excludeUserId ? { NOT: { id: options.excludeUserId } } : {}),
    },
    select: USER_LOOKUP_SELECT,
    take: 8,
  });
  return distinctUsersById(rows);
}

export async function lookupAuthIdentifier(
  identifier: string,
  options?: PhoneIdentityOptions
): Promise<AuthIdentifierLookupResult> {
  const kind = classifyAuthIdentifier(identifier);
  if (kind === "empty") return { kind: "empty" };

  if (kind === "email") {
    const trimmed = identifier.trim();
    const normalized = normalizeAuthEmail(trimmed);
    const emails = [...new Set([normalized, trimmed].filter(Boolean))];
    const rows = distinctUsersById(
      await prisma.user.findMany({
        where: { email: { in: emails } },
        select: USER_LOOKUP_SELECT,
        take: 4,
      })
    );
    const match = classifyIdentityMatchCount(rows.length);
    if (match === "none") return { kind: "none", identifierType: "email" };
    if (match === "ambiguous") return { kind: "ambiguous", identifierType: "email" };
    return { kind: "unique", identifierType: "email", user: rows[0]! };
  }

  const rows = await findUsersByPhoneCandidates(identifier, options);
  const match = classifyIdentityMatchCount(rows.length);
  if (match === "none") return { kind: "none", identifierType: "phone" };
  if (match === "ambiguous") return { kind: "ambiguous", identifierType: "phone" };
  return { kind: "unique", identifierType: "phone", user: rows[0]! };
}

export async function phoneIdentityTaken(
  phone: string,
  options?: PhoneIdentityOptions & { excludeUserId?: string }
): Promise<"available" | "taken" | "ambiguous"> {
  const rows = await findUsersByPhoneCandidates(phone, options);
  const match = classifyIdentityMatchCount(rows.length);
  if (match === "none") return "available";
  if (match === "ambiguous") return "ambiguous";
  return "taken";
}
