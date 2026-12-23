import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("qr analytics event stats bounds", () => {
  it("caps today's valid scans used for the hourly chart", () => {
    const source = readFileSync(new URL("../qr-analytics.service.ts", import.meta.url), "utf8");
    assert.match(source, /HOURLY_CHECKIN_SAMPLE_LIMIT = 5_000/);
    const stats = source.slice(source.indexOf("async getEventStats"), source.indexOf("async getFailedScans"));
    const hourlyAt = stats.indexOf('result: "VALID", createdAt: { gte: dayStart }');
    assert.ok(hourlyAt >= 0);
    const takeAt = stats.indexOf("take: HOURLY_CHECKIN_SAMPLE_LIMIT", hourlyAt);
    assert.ok(takeAt > hourlyAt, "hourly sample must set take after the day filter");
    assert.match(stats, /take: 500/);
  });
});
