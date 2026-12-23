import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { categoryMatch } from "@/services/vendor-os/vendor-directory.service";

describe("vendor directory categoryMatch", () => {
  it("matches Caterers display label against legacy catering category text", () => {
    const clause = categoryMatch("Caterers");
    const serialized = JSON.stringify(clause);
    assert.match(serialized, /catering/);
    assert.match(serialized, /caterers/);
  });

  it("matches slug filters from the marketplace rail", () => {
    const clause = categoryMatch("photographers");
    const serialized = JSON.stringify(clause);
    assert.match(serialized, /photographers/);
  });
});