import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCelePalmMatcher } from "@/lib/celepalm/matcher";

describe("CelePalm matcher", () => {
  it("refuses recognition and cannot authorize a payment", async () => {
    const matcher = getCelePalmMatcher();
    const result = await matcher.match({ subjectId: "person-1" });
    assert.equal(matcher.recognizes, false);
    assert.equal(matcher.authorizesPayments, false);
    assert.equal(result.matched, false);
    assert.equal(result.reason, "MATCHER_NOT_CONFIGURED");
  });
});
