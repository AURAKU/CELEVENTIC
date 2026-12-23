import { isolatedPasswordResetHttp } from "@/lib/testing/isolated-sqlite/marks/password-reset-http";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { PASSWORD_RESET_PUBLIC_MESSAGE } from "@/lib/auth/password-reset";
import { closeTestRedisClient } from "@/lib/testing/close-test-redis";
import {
  assertDisposableDatabaseUrl,
  removeIsolatedSqliteFiles,
} from "@/lib/testing/isolated-sqlite";

/**
 * HTTP route acceptance for password reset.
 * Mail is written under /tmp. Redis must be reachable. No provider is called.
 * Self-provisions a unique file under /tmp/next1529-http-reset/ before Prisma loads.
 */

process.env.CELEVENTIC_APP_ENV = "production";
process.env.NEXT_PUBLIC_APP_URL = "https://www.celeventic.com";
process.env.NEXTAUTH_URL = "https://www.celeventic.com";
process.env.CELEVENTIC_EMAIL_CAPTURE = "1";
const RUN = randomUUID().slice(0, 8);
const MAILBOX = `/tmp/next1529-mail-${process.pid}-${RUN}.jsonl`;
process.env.CELEVENTIC_EMAIL_CAPTURE_PATH = MAILBOX;
process.env.REDIS_URL ??= "redis://127.0.0.1:6379";
delete process.env.RESEND_API_KEY;

const EMAIL = `http-reset-${RUN}@example.test`;
const PREVIOUS_PASSWORD = "previous-stable-pass";
const NEXT_PASSWORD = "correct-horse-battery";

type Prisma = (typeof import("../../../lib/prisma"))["prisma"];
let prisma: Prisma;
let userId = "";

async function loadPrisma(): Promise<Prisma> {
  if (!prisma) ({ prisma } = await import("../../../lib/prisma"));
  return prisma;
}

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://127.0.0.1${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": `198.51.100.${RUN.charCodeAt(0) % 200}`,
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function lastMail(): { to: string; body: string } {
  const lines = fs.readFileSync(MAILBOX, "utf8").trim().split("\n");
  return JSON.parse(lines[lines.length - 1]);
}

before(async () => {
  assert.ok(process.env.DATABASE_URL?.includes("/tmp/next1529-http-reset/"));
  assert.ok(process.env.DATABASE_URL?.includes(isolatedPasswordResetHttp.dbPath));
  assertDisposableDatabaseUrl(process.env.DATABASE_URL ?? "", isolatedPasswordResetHttp.markPath);
  assert.equal(/production\.db|celeventic-production|customer/.test(process.env.DATABASE_URL ?? ""), false);
  assert.equal(process.env.NODE_ENV, "production");
  fs.rmSync(MAILBOX, { force: true });
  const db = await loadPrisma();
  const user = await db.user.create({
    data: {
      name: `HTTP Reset ${RUN}`,
      email: EMAIL,
      status: "ACTIVE",
      passwordHash: await hashPassword(PREVIOUS_PASSWORD),
    },
  });
  userId = user.id;
});

after(async () => {
  try {
    const db = await loadPrisma();
    if (userId) {
      await db.verificationToken.deleteMany({ where: { identifier: `pwdreset:${EMAIL}` } });
      await db.user.delete({ where: { id: userId } }).catch(() => {});
    }
    await db.$disconnect();
  } finally {
    const { redis } = await import("@/lib/redis");
    await closeTestRedisClient(redis);
    removeIsolatedSqliteFiles(isolatedPasswordResetHttp.markPath);
    fs.rmSync(MAILBOX, { force: true });
  }
});

describe("password reset HTTP routes", () => {
  it("captures a canonical link and redeems it once", async () => {
    const { POST: forgot } = await import("@/app/api/auth/forgot-password/route");
    const { POST: reset } = await import("@/app/api/auth/reset-password/route");
    const { hashPasswordResetToken } = await import("@/lib/auth/password-reset");
    const { communicationService } = await import("@/services/communications/communication.service");

    process.env.CELEVENTIC_EMAIL_CAPTURE_PATH = "/etc/passwd";
    await assert.rejects(
      () =>
        communicationService.sendTransactionalEmail({
          to: "nowhere@example.test",
          subject: "nope",
          body: "nope",
        }),
      /Email capture path must stay under \/tmp/
    );
    process.env.CELEVENTIC_EMAIL_CAPTURE_PATH = MAILBOX;

    const created = await forgot(
      post("/api/auth/forgot-password", { email: EMAIL }, {
        host: "evil.example",
        "x-forwarded-host": "127.0.0.1:3025",
        "x-forwarded-proto": "http",
      })
    );
    assert.equal(created.status, 200);
    const createdBody = await created.json();
    assert.equal(createdBody.ok, true);
    assert.equal(JSON.stringify(createdBody).includes("http"), false);

    const mail = lastMail();
    assert.equal(mail.to, EMAIL);
    const link = mail.body.split("\n").find((line) => line.startsWith("https://"));
    assert.ok(link);
    const url = new URL(link!);
    assert.equal(url.origin, "https://www.celeventic.com");
    assert.equal(url.pathname, "/auth/reset-password");
    assert.equal(/localhost|127\.0\.0\.1|evil\.example|:3025|:3000/.test(link!), false);
    const token = url.searchParams.get("token") ?? "";
    assert.ok(token.length > 20);

    const db = await loadPrisma();
    const row = await db.verificationToken.findFirst({ where: { identifier: `pwdreset:${EMAIL}` } });
    assert.ok(row);
    assert.equal(row!.token, hashPasswordResetToken(token));
    assert.equal(row!.token.includes(token), false);

    const tooShort = await reset(post("/api/auth/reset-password", { token, password: "short" }));
    assert.equal(tooShort.status, 400);
    const still = await db.verificationToken.findFirst({ where: { identifier: `pwdreset:${EMAIL}` } });
    assert.ok(still);

    const first = await reset(post("/api/auth/reset-password", { token, password: NEXT_PASSWORD }));
    assert.equal(first.status, 200);
    const updated = await db.user.findUnique({ where: { id: userId } });
    assert.equal(await verifyPassword(NEXT_PASSWORD, updated?.passwordHash), true);
    assert.equal(await verifyPassword(PREVIOUS_PASSWORD, updated?.passwordHash), false);
    const { verifyCredentials } = await import("@/lib/auth/login-diagnostics");
    const signedIn = await verifyCredentials(EMAIL, NEXT_PASSWORD);
    assert.equal(signedIn.ok, true);
    const rejected = await verifyCredentials(EMAIL, PREVIOUS_PASSWORD);
    assert.equal(rejected.ok, false);
    const second = await reset(post("/api/auth/reset-password", { token, password: NEXT_PASSWORD }));
    assert.equal(second.status, 400);

    const again = await forgot(
      post("/api/auth/forgot-password", { email: EMAIL }, { "x-forwarded-host": "evil.example" })
    );
    assert.equal(again.status, 200);
    const secondToken = new URL(
      lastMail().body.split("\n").find((line) => line.startsWith("https://"))!
    ).searchParams.get("token")!;
    await db.verificationToken.updateMany({
      where: { identifier: `pwdreset:${EMAIL}` },
      data: { expires: new Date(Date.now() - 60_000) },
    });
    const stale = await reset(
      post("/api/auth/reset-password", { token: secondToken, password: NEXT_PASSWORD })
    );
    assert.equal(stale.status, 400);

    const unknown = await forgot(post("/api/auth/forgot-password", { email: `missing-${RUN}@example.test` }));
    assert.equal(unknown.status, 200);
    const unknownBody = await unknown.json();
    assert.equal(unknownBody.message, PASSWORD_RESET_PUBLIC_MESSAGE);
    assert.equal(unknownBody.message, createdBody.message);

    let limited = created;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      limited = await forgot(post("/api/auth/forgot-password", { email: EMAIL }));
      if (limited.status === 429) break;
    }
    assert.equal(limited.status, 429);

    const { redis } = await import("@/lib/redis");
    redis?.disconnect();
    const closed = await forgot(post("/api/auth/forgot-password", { email: `closed-${RUN}@example.test` }));
    assert.equal(closed.status, 503);
  });
});
