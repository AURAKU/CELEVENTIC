import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import path from "node:path";

const route = readFileSync(
  path.resolve(__dirname, "../../../app/api/scan/resolve/route.ts"),
  "utf8"
);

describe("scan resolve mobile contract", () => {
  it("marks every JSON body with api version 1 and the stable header", () => {
    assert.match(route, /"X-Celeventic-Api":\s*"1"/);
    const apiMarkers = route.match(/api:\s*1/g) ?? [];
    assert.ok(apiMarkers.length >= 4, "401, 429, success, and catch bodies include api: 1");
    assert.match(route, /outcome:\s*result\.outcome/);
    assert.match(route, /href:\s*result\.href/);
  });
});
