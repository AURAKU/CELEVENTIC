import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CELEPALM_COPY_KEYS, celepalmCopy } from "@/lib/celepalm/copy";
import { getCelePalmMatcher } from "@/lib/celepalm/matcher";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("CelePalm copy and admin honesty", () => {
  it("covers EN FR and zh for every copy key", () => {
    for (const key of CELEPALM_COPY_KEYS) {
      assert.ok(celepalmCopy(key, "en").length > 0, key);
      assert.ok(celepalmCopy(key, "fr").length > 0, key);
      assert.ok(celepalmCopy(key, "zh").length > 0, key);
    }
  });

  it("keeps matching and payment authorization off", () => {
    const matcher = getCelePalmMatcher();
    assert.equal(matcher.recognizes, false);
    assert.equal(matcher.authorizesPayments, false);
  });

  it("admin route never exposes template bytes and reports templatesStored honestly", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/api/admin/celepalm/route.ts"), "utf8");
    assert.match(src, /templatesStored/);
    assert.match(src, /countActiveCameraCredentials/);
    assert.equal(src.includes("templateBytes"), false);
    assert.equal(/embedding[A-Z]|embeddings:/.test(src), false);
  });

  it("recognize route rate-limits and never authorizes payments", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/api/v2/celepalm/recognize/route.ts"), "utf8");
    assert.match(src, /rateLimit\(`celepalm:recognize:/);
    assert.match(src, /authorizesPayments: matcher.authorizesPayments/);
    assert.match(src, /redirectUrl: null/);
    assert.equal(src.includes("matched: true"), false);
  });
});
