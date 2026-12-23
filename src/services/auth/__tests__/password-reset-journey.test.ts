import { isolatedPasswordResetJourney } from "@/lib/testing/isolated-sqlite/marks/password-reset-journey";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  assertDisposableDatabaseUrl,
  removeIsolatedSqliteFiles,
} from "@/lib/testing/isolated-sqlite";

/**
 * Password-reset creation and redemption on an isolated database.
 * The mailer is replaced in-process. No message is sent.
 * Self-provisions a unique file under /tmp/next1529-reset/ before Prisma loads.
 */

process.env.CELEVENTIC_APP_ENV = "production";
process.env.NEXT_PUBLIC_APP_URL = "https://www.celeventic.com";
process.env.NEXTAUTH_URL = "https://www.celeventic.com";
delete process.env.REDIS_URL;
delete process.env.RESEND_API_KEY;

const RUN = randomUUID().slice(0, 8);

type Prisma = (typeof import("../../../lib/prisma"))["prisma"];
let prisma: Prisma;
let userId = "";
let restoreMail: (() => void) | null = null;

async function loadPrisma(): Promise<Prisma> {
  if (!prisma) ({ prisma } = await import("../../../lib/prisma"));
  return prisma;
}

before(async () => {
  assert.ok(process.env.DATABASE_URL?.includes("/tmp/next1529-reset/"));
  assert.ok(process.env.DATABASE_URL?.includes(isolatedPasswordResetJourney.dbPath));
  assertDisposableDatabaseUrl(process.env.DATABASE_URL ?? "", isolatedPasswordResetJourney.markPath);
  assert.equal(/production\.db|celeventic-production|customer/.test(process.env.DATABASE_URL ?? ""), false);
  assert.equal(process.env.NODE_ENV, "production");
  const db = await loadPrisma();
  const user = await db.user.create({
    data: {
      name: `Reset Guest ${RUN}`,
      email: `reset-${RUN}@example.test`,
      status: "ACTIVE",
      passwordHash: "existing-hash",
    },
  });
  userId = user.id;
});

after(async () => {
  restoreMail?.();
  try {
    const db = await loadPrisma();
    if (userId) {
      await db.verificationToken.deleteMany({ where: { identifier: `pwdreset:reset-${RUN}@example.test` } });
      await db.user.delete({ where: { id: userId } }).catch(() => {});
    }
    await db.$disconnect();
  } finally {
    removeIsolatedSqliteFiles(isolatedPasswordResetJourney.markPath);
  }
});

describe("password reset journey", () => {
  it("emails only the canonical link, stores a hash, and accepts the token once", async () => {
    const { communicationService } = await import("@/services/communications/communication.service");
    const { requestPasswordReset, consumePasswordReset } = await import(
      "@/services/auth/password-reset.service"
    );
    const { hashPasswordResetToken } = await import("@/lib/auth/password-reset");
    const { resolveAppUrl } = await import("@/lib/app-url");
    const { rateLimitHighRisk } = await import("@/lib/rate-limit");

    assert.equal(
      resolveAppUrl({ host: "evil.example", protocol: "http", nodeEnv: "production" }),
      "https://www.celeventic.com"
    );
    assert.equal(
      resolveAppUrl({
        host: "127.0.0.1:3025",
        protocol: "http",
        nodeEnv: "production",
      }),
      "https://www.celeventic.com"
    );

    const limited = await rateLimitHighRisk(`password-reset:probe-${RUN}`, 5, 3600, true);
    assert.equal(limited.success, false);
    assert.equal(limited.failClosed, true);

    const captured: { mail: { to: string; body: string } | null } = { mail: null };
    const original = communicationService.sendTransactionalEmail.bind(communicationService);
    communicationService.sendTransactionalEmail = async (params) => {
      captured.mail = params;
      throw new Error("captured-reset-email");
    };
    restoreMail = () => {
      communicationService.sendTransactionalEmail = original;
    };

    await requestPasswordReset(`reset-${RUN}@example.test`, "https://evil.example");
    assert.ok(captured.mail);
    assert.equal(captured.mail.to, `reset-${RUN}@example.test`);
    const link = captured.mail.body.split("\n").find((line: string) => line.startsWith("https://"));
    assert.ok(link);
    const url = new URL(link!);
    assert.equal(url.origin, "https://www.celeventic.com");
    assert.equal(url.pathname, "/auth/reset-password");
    assert.equal(/localhost|127\.0\.0\.1|evil\.example|:3025|:3000/.test(link!), false);
    const token = url.searchParams.get("token") ?? "";
    assert.ok(token.length > 20);

    const db = await loadPrisma();
    const row = await db.verificationToken.findFirst({
      where: { identifier: `pwdreset:reset-${RUN}@example.test` },
    });
    assert.ok(row);
    assert.equal(row!.token, hashPasswordResetToken(token));
    assert.equal(row!.token.includes(token), false);

    const expired = await consumePasswordReset(token, "short");
    assert.equal(expired.ok, false);

    const first = await consumePasswordReset(token, "correct-horse");
    assert.equal(first.ok, true);
    const second = await consumePasswordReset(token, "correct-horse");
    assert.equal(second.ok, false);

    await requestPasswordReset(`reset-${RUN}@example.test`, "http://127.0.0.1:3025");
    const again = captured.mail?.body.split("\n").find((line: string) => line.startsWith("https://"));
    const secondToken = new URL(again!).searchParams.get("token") ?? "";
    await db.verificationToken.updateMany({
      where: { identifier: `pwdreset:reset-${RUN}@example.test` },
      data: { expires: new Date(Date.now() - 60_000) },
    });
    const stale = await consumePasswordReset(secondToken, "correct-horse");
    assert.equal(stale.ok, false);
  });
});
