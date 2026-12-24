import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  DEFAULT_PRODUCTION_SQLITE_PATH,
  livePaymentNetworkRefusal,
  resolveSqliteFilePath,
  sanitizeLiveChargeRefusal,
} from "@/lib/payments/live-charge-guard";

const productionSqlite = `file:${DEFAULT_PRODUCTION_SQLITE_PATH}`;

const production = {
  NODE_ENV: "production",
  PORT: "3001",
  CELEVENTIC_PAYMENT_ENV: "production",
  DATABASE_URL: productionSqlite,
  NEXTAUTH_URL: "https://www.celeventic.com",
  NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
  CELEVENTIC_PRODUCTION_DATABASE_PATH: DEFAULT_PRODUCTION_SQLITE_PATH,
};

function guardEnv(overrides: Record<string, string | undefined>): NodeJS.ProcessEnv {
  const next: NodeJS.ProcessEnv = { NODE_ENV: "test" };
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) next[key] = value;
  }
  return next;
}

describe("live payment network guard", () => {
  it("refuses tests even when an allow flag and a production class are set", () => {
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          ...production,
          NODE_TEST_CONTEXT: "1",
          CELEVENTIC_ALLOW_LIVE_PAYMENTS: "1",
        })
      ) ?? "",
      /Automated tests/
    );
  });

  it("refuses sandbox, integration, local files, and local URLs without an override", () => {
    assert.match(livePaymentNetworkRefusal(guardEnv({ ...production, CELEVENTIC_PAYMENT_ENV: "sandbox" })) ?? "", /sandbox/);
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          CELEVENTIC_ALLOW_LIVE_PAYMENTS: "1",
          DATABASE_URL: "file:/tmp/shop-moq.db",
          NEXTAUTH_URL: "https://www.celeventic.com",
        })
      ) ?? "",
      /local copy/
    );
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          CELEVENTIC_ALLOW_LIVE_PAYMENTS: "1",
          CELEVENTIC_PAYMENT_ENV: "production",
          DATABASE_URL: "postgresql://celeventic@db.internal:5432/celeventic",
          NEXTAUTH_URL: "http://127.0.0.1:3025",
        })
      ) ?? "",
      /local app URL/
    );
  });

  it("allows authorized production sqlite only with payment env, runtime, origin, path identity, and port 3001", () => {
    assert.equal(livePaymentNetworkRefusal(guardEnv(production)), null);
  });

  it("does not allow production sqlite when CELEVENTIC_PAYMENT_ENV is unset", () => {
    const { CELEVENTIC_PAYMENT_ENV: _ignored, ...withoutClass } = production;
    assert.match(
      livePaymentNetworkRefusal(guardEnv(withoutClass)) ?? "",
      /CELEVENTIC_PAYMENT_ENV=production/
    );
  });

  it("does not allow CELEVENTIC_PAYMENT_ENV=production to skip sqlite identity", () => {
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          ...production,
          DATABASE_URL: "file:/tmp/production.db",
        })
      ) ?? "",
      /local copy/
    );
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          ...production,
          DATABASE_URL: "file:/home/celeadmin/apps/celeventic-integration-payments/prisma/production.db",
        })
      ) ?? "",
      /local copy/
    );
  });

  it("refuses a copied production.db that satisfies NODE_ENV, payment env, and canonical origin", () => {
    const lab = mkdtempSync(path.join(tmpdir(), "celeventic-copied-production-XXXXXX"));
    const copied = path.join(lab, "production.db");
    writeFileSync(copied, "copied-production-book");
    try {
      assert.match(
        livePaymentNetworkRefusal(
          guardEnv({
            ...production,
            DATABASE_URL: `file:${copied}`,
            CELEVENTIC_PRODUCTION_DATABASE_PATH: copied,
          })
        ) ?? "",
        /local copy|not the approved production book/
      );
      assert.match(
        livePaymentNetworkRefusal(
          guardEnv({
            NODE_ENV: "production",
            PORT: "3001",
            CELEVENTIC_PAYMENT_ENV: "production",
            DATABASE_URL: `file:${copied}`,
            NEXTAUTH_URL: "https://www.celeventic.com",
            NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
            CELEVENTIC_PRODUCTION_DATABASE_PATH: DEFAULT_PRODUCTION_SQLITE_PATH,
          })
        ) ?? "",
        /local copy|not the approved production book/
      );
    } finally {
      rmSync(lab, { recursive: true, force: true });
    }
  });

  it("refuses a copied production.db outside tmp even when every production condition is set", () => {
    const lab = mkdtempSync("/home/celeadmin/celeventic-copied-production-XXXXXX");
    const copied = path.join(lab, "production.db");
    writeFileSync(copied, "copied-production-book");
    try {
      assert.match(
        livePaymentNetworkRefusal(
          guardEnv({
            ...production,
            DATABASE_URL: `file:${copied}`,
          })
        ) ?? "",
        /not the approved production book/
      );
    } finally {
      rmSync(lab, { recursive: true, force: true });
    }
  });

  it("refuses a relocated CELEVENTIC_PRODUCTION_DATABASE_PATH even when DATABASE_URL matches it", () => {
    const relocated = "/var/lib/celeventic/production.db";
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          ...production,
          DATABASE_URL: `file:${relocated}`,
          CELEVENTIC_PRODUCTION_DATABASE_PATH: relocated,
        })
      ) ?? "",
      /not the approved production book/
    );
  });

  it("allows postgres on the authorized production runtime", () => {
    assert.equal(
      livePaymentNetworkRefusal(
        guardEnv({
          ...production,
          DATABASE_URL: "postgresql://celeventic@db.internal:5432/celeventic",
        })
      ),
      null
    );
  });

  it("refuses a production.db basename that is not the approved path", () => {
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          ...production,
          DATABASE_URL: "file:/var/lib/celeventic/production.db",
        })
      ) ?? "",
      /not the approved production book/
    );
  });

  it("refuses the apex origin even on the approved sqlite book", () => {
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          ...production,
          NEXTAUTH_URL: "https://celeventic.com",
          NEXT_PUBLIC_APP_URL: "https://celeventic.com",
        })
      ) ?? "",
      /canonical production origin/
    );
  });

  it("refuses isolated verification port 3020 even on the approved sqlite book", () => {
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          ...production,
          PORT: "3020",
        })
      ) ?? "",
      /port 3001/
    );
  });

  it("refuses preview port 3000 even when NODE_ENV is production", () => {
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          ...production,
          PORT: "3000",
        })
      ) ?? "",
      /port 3001/
    );
  });

  it("does not treat the allow flag as a production class", () => {
    assert.match(
      livePaymentNetworkRefusal(guardEnv({ CELEVENTIC_ALLOW_LIVE_PAYMENTS: "1" })) ?? "",
      /does not open a live payment/
    );
  });

  it("keeps initializePayment as the single live-charge gate for provider checkout", () => {
    const fs = require("node:fs") as typeof import("node:fs");
    const pathMod = require("node:path") as typeof import("node:path");
    const source = fs.readFileSync(
      new URL("../../../services/payments/payment.service.ts", import.meta.url),
      "utf8"
    );
    assert.match(source, /livePaymentNetworkRefusal\(\)/);
    assert.match(source, /liveChargeCorrelationId\(\)/);

    const roots = ["src/app", "src/services"];
    const callers: string[] = [];
    function walk(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = pathMod.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
          continue;
        }
        if (!entry.name.endsWith(".ts") && !entry.name.endsWith(".tsx")) continue;
        if (full.includes("/__tests__/")) continue;
        const text = fs.readFileSync(full, "utf8");
        if (text.includes("paymentService.initializePayment") || text.includes("adapter.initializePayment")) {
          callers.push(full);
        }
      }
    }
    for (const root of roots) walk(root);
    assert.ok(callers.some((file) => file.endsWith("gift-payment.service.ts")));
    assert.ok(callers.some((file) => file.endsWith("initialize/route.ts")));
    assert.ok(callers.every((file) => !file.includes("transfer.service.ts")));
  });

  it("resolves sqlite file URLs and redacts paths from client messages", () => {
    assert.equal(
      resolveSqliteFilePath(`file:${DEFAULT_PRODUCTION_SQLITE_PATH}`),
      DEFAULT_PRODUCTION_SQLITE_PATH
    );
    assert.equal(
      sanitizeLiveChargeRefusal(`refused file:${DEFAULT_PRODUCTION_SQLITE_PATH}`).includes("/home/"),
      false
    );
  });
});
