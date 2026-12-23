import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

describe("CelePay wallet summary honesty", () => {
  it("aligns sandbox top-up visibility with the POST gate and keeps live money flagged separately", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/api/v2/celewallet/summary/route.ts"), "utf8");
    assert.match(src, /environment: "SANDBOX"/);
    assert.match(src, /liveFinancialEnabled: isEcosystemFeatureEnabled\("liveWallet"\)/);
    assert.match(
      src,
      /sandboxTopUpAllowed:\s*process\.env\.NODE_ENV !== "production" \|\| isEcosystemFeatureEnabled\("sandboxWallet"\)/
    );
    const post = src.slice(src.indexOf("export async function POST"));
    assert.match(post, /process\.env\.NODE_ENV === "production" && !isEcosystemFeatureEnabled\("sandboxWallet"\)/);
    assert.match(post, /Sandbox test credit \(not real money\)/);
  });

  it("transfer route requires a payment authorization token", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/api/v2/celewallet/transfer/route.ts"), "utf8");
    assert.match(src, /authorizationToken: z.string\(\)\.min\(12\)/);
    assert.match(src, /environment: "SANDBOX"/);
    assert.match(src, /idempotencyKey: z.string\(\)\.min\(8\)/);
  });
});
