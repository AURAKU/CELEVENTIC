import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { discoverApplicationRoutes, routeInventorySummary } from "@/quality/discover-routes";
import { approvedEarningRule, EARNING_RULES } from "@/services/celerewards/earning-rules";

const appDir = join(process.cwd(), "src/app");

describe("quality guardian route inventory", () => {
  it("matches the committed inventory and does not treat discovery as acceptance", () => {
    const discovered = discoverApplicationRoutes(appDir);
    const committed = JSON.parse(
      readFileSync(join(process.cwd(), "src/quality/route-inventory.json"), "utf8")
    ) as { routes: Array<{ id: string; acceptance: string }> };
    assert.deepEqual(
      discovered.map((route) => route.id),
      committed.routes.map((route) => route.id)
    );
    assert.equal(discovered.every((route) => route.acceptance === "not_verified"), true);
    assert.equal(committed.routes.every((route) => route.acceptance === "not_verified"), true);
    const summary = routeInventorySummary(discovered);
    assert.equal(summary.verified, 0);
    assert.ok(summary.pages > 100);
    assert.ok(summary.handlers > 100);
    assert.equal(discovered.some((route) => route.path.includes("(")), false);
  });
});

describe("cele rewards earning rules", () => {
  it("keeps the booking candidate provisional and does not approve a credit", () => {
    const booking = EARNING_RULES.find((rule) => rule.event === "BOOKING_COMPLETED");
    assert.ok(booking);
    assert.equal(booking.status, "provisional");
    assert.equal(booking.points, 25);
    assert.equal(booking.movesGhs, false);
    assert.equal(approvedEarningRule("BOOKING_COMPLETED"), null);
  });
});
