import { cache } from "react";
import { NextAuthOptions, getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { canAccessAdminPanel } from "@/lib/rbac";
import {
  clientIpFromAuthHeaders,
  enforceCredentialsLoginLimit,
} from "@/lib/auth/credentials-login-limit";
import { verifyCredentials, toSafeLoginMessage, LoginFailureReason } from "@/lib/auth/login-diagnostics";
import { localCallbackBase, sameOriginCallback } from "@/lib/auth/local-callback-origin";
import { evaluateOAuthSignInPolicy } from "@/lib/auth/oauth-linking-policy";
import { authLog } from "@/lib/auth/auth-logger";
import {
  applySyncedUserToToken,
  invalidateAuthToken,
  isTokenIssuedBeforeInvalidation,
  syncUserTokenFromDb,
} from "@/lib/auth/sync-user-token";
import type { UserRole } from "@prisma/client";

export { canAccessAdminPanel as isAdminRole };

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email?: string | null;
      phone?: string | null;
      name?: string | null;
      image?: string | null;
      role: UserRole;
      isAdminView?: boolean;
      accountType?: string | null;
      onboardingCompletedAt?: string | null;
    };
  }
  interface User {
    role: UserRole;
    phone?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: UserRole;
    phone?: string | null;
    isAdminView?: boolean;
    invalid?: boolean;
    accountType?: string | null;
    onboardingCompletedAt?: string | null;
  }
}

interface SessionUpdate {
  isAdminView?: boolean;
}

// Secure cookie names require HTTPS. Using them with NODE_ENV=production on
// http://localhost breaks middleware auth (Secure cookies are not sent over HTTP).
const useSecureCookies = process.env.NEXTAUTH_URL?.startsWith("https://") === true;
const nextAuthUrlIsLocal =
  Boolean(process.env.NEXTAUTH_URL) &&
  /^(https?:\/\/)?(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(process.env.NEXTAUTH_URL!);
// Trust Host for local preview (dev, or production-mode next start on loopback).
// Public www production keeps NEXTAUTH_URL=https://www.celeventic.com and does not match.
const trustLocalPreviewHost =
  process.env.AUTH_TRUST_HOST === "true" &&
  (process.env.NODE_ENV !== "production" || nextAuthUrlIsLocal);

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as NextAuthOptions["adapter"],
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  ...(trustLocalPreviewHost ? ({ trustHost: true } as Partial<NextAuthOptions>) : {}),
  cookies: useSecureCookies
    ? {
        sessionToken: {
          name: "__Secure-next-auth.session-token",
          options: { httpOnly: true, sameSite: "lax", path: "/", secure: true },
        },
      }
    : undefined,
  pages: {
    signIn: "/auth/login",
    error: "/auth/login",
  },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      // Phase 10.1B security hardening: never implicitly link OAuth accounts by email collision.
      allowDangerousEmailAccountLinking: false,
    }),
    CredentialsProvider({
      id: "passkey",
      name: "passkey",
      credentials: {
        ticket: { label: "Passkey ticket", type: "text" },
      },
      async authorize(credentials) {
        const ticket = credentials?.ticket?.trim() ?? "";
        if (!ticket) return null;
        const { consumePasskeyLoginTicket } = await import("@/services/auth/webauthn.service");
        const user = await consumePasskeyLoginTicket(ticket);
        if (!user) return null;
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
    CredentialsProvider({
      id: "credentials",
      name: "credentials",
      credentials: {
        identifier: { label: "Email or Phone", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        const decision = await enforceCredentialsLoginLimit({
          ip: clientIpFromAuthHeaders(req?.headers),
          identifier: credentials?.identifier ?? "",
        });
        if (!decision.ok) {
          authLog("login_failure", {
            reason: decision.failClosed ? "LOGIN_LIMITER_UNAVAILABLE" : "LOGIN_RATE_LIMITED",
          });
          throw new Error(decision.message);
        }

        const result = await verifyCredentials(
          credentials?.identifier ?? "",
          credentials?.password ?? ""
        );
        if (result.ok) return result.user;

        if (
          result.reason === LoginFailureReason.ACCOUNT_SUSPENDED ||
          result.reason === LoginFailureReason.EMAIL_NOT_VERIFIED ||
          result.reason === LoginFailureReason.DATABASE_ERROR ||
          result.reason === LoginFailureReason.MISSING_CREDENTIALS
        ) {
          throw new Error(toSafeLoginMessage(result.reason));
        }
        return null;
      },
    }),
  ],
  callbacks: {
    async redirect({ url, baseUrl }) {
      let effective = baseUrl;
      // Honor SSH-forwarded Host for local bases (dev and production-mode lab preview).
      // Public production baseUrl stays canonical via localCallbackBase.
      try {
        const { headers } = await import("next/headers");
        const h = await headers();
        effective = localCallbackBase({
          baseUrl,
          host: h.get("x-forwarded-host") ?? h.get("host"),
          protocol: h.get("x-forwarded-proto"),
          nodeEnv: process.env.NODE_ENV ?? "development",
        });
      } catch {
        effective = baseUrl;
      }
      return sameOriginCallback(url, effective);
    },
    async signIn({ account, profile, user }) {
      if (!account || account.provider === "credentials" || account.provider === "passkey") {
        return true;
      }

      if (account.provider === "google") {
        try {
          const { isProviderEnabled } = await import("@/lib/integrations/integration-runtime");
          if (!(await isProviderEnabled("GOOGLE_OAUTH"))) {
            authLog("oauth_signin_blocked", {
              provider: "google",
              reason: "google_oauth_disabled_or_unconfigured",
            });
            return "/auth/login?error=OAuthCallback";
          }
        } catch {
          return "/auth/login?error=OAuthCallback";
        }
      }

      const rawEmail = (profile?.email ?? user?.email ?? "").trim().toLowerCase();
      const providerEmailVerified = Boolean(
        (profile as { email_verified?: boolean } | undefined)?.email_verified === true
      );

      let existingUser: {
        id: string;
        status: string;
        hasPasswordHash: boolean;
        hasLinkedProviderAccount: boolean;
      } | null = null;

      if (rawEmail) {
        const dbUser = await prisma.user.findUnique({
          where: { email: rawEmail },
          select: {
            id: true,
            status: true,
            passwordHash: true,
            accounts: {
              where: {
                provider: account.provider,
                providerAccountId: account.providerAccountId,
              },
              select: { id: true },
            },
          },
        });
        if (dbUser) {
          existingUser = {
            id: dbUser.id,
            status: dbUser.status,
            hasPasswordHash: Boolean(dbUser.passwordHash),
            hasLinkedProviderAccount: dbUser.accounts.length > 0,
          };
        }
      }

      const decision = evaluateOAuthSignInPolicy({
        provider: account.provider,
        providerEmailVerified,
        normalizedEmail: rawEmail || null,
        existingUser,
      });

      if (!decision.allowed) {
        authLog("oauth_signin_blocked", {
          provider: account.provider,
          reason: decision.reason ?? "blocked",
        });
        return `/auth/login?error=${encodeURIComponent(decision.safeErrorCode ?? "OAuthAccountNotLinked")}`;
      }

      return true;
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.phone = user.phone;
        token.invalid = false;
      }
      if (trigger === "update" && session) {
        const update = session as SessionUpdate;
        if (update.isAdminView !== undefined) token.isAdminView = update.isAdminView;
      }

      if (token.id && !token.invalid) {
        try {
          const synced = await syncUserTokenFromDb(token.id);
          if (!synced) {
            authLog("jwt_invalidated", { userId: token.id, reason: "missing_or_suspended" });
            return invalidateAuthToken(token);
          }
          if (isTokenIssuedBeforeInvalidation(token.iat as number | undefined, synced.sessionInvalidatedAt)) {
            authLog("jwt_invalidated", { userId: token.id, reason: "force_logout" });
            return invalidateAuthToken(token);
          }
          authLog("jwt_sync", { userId: token.id, role: synced.role });
          return applySyncedUserToToken(token, synced);
        } catch (error) {
          // Missing DATABASE_URL must not take down every page that reads a session.
          console.warn("[auth] jwt sync skipped", error);
          return token;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (token.invalid || !token.id) {
        return { ...session, user: undefined };
      }
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.phone = token.phone;
        session.user.isAdminView = token.isAdminView;
        session.user.accountType = token.accountType ?? null;
        session.user.onboardingCompletedAt = token.onboardingCompletedAt ?? null;
        if (token.name) session.user.name = token.name as string;
        if (token.email) session.user.email = token.email as string;
        if (token.picture) session.user.image = token.picture as string;
      }
      return session;
    },
  },
};

export const getSession = cache(async () => {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  return session;
});

export async function requireAuth() {
  const session = await getSession();
  if (!session?.user) throw new Error("Unauthorized");
  return session;
}

export async function requireAdmin() {
  const session = await requireAuth();
  if (!canAccessAdminPanel(session.user.role)) throw new Error("Forbidden");
  return session;
}

export async function forceLogoutUser(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { sessionInvalidatedAt: new Date() },
  });
}
