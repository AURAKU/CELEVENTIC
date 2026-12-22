import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  incompleteOnboardingRedirectsToGettingStarted,
  isFirstRunDashboardPath,
} from "../first-run-dashboard-access";

const unfinishedHost = {
  onboardingCompletedAt: null,
  isVendor: false,
  accountType: "EVENT_OWNER",
} as const;

describe("first-run dashboard access", () => {
  it("lets the door scanner through the same gate as QR admission", () => {
    assert.equal(isFirstRunDashboardPath("/dashboard/scan"), true);
    assert.equal(isFirstRunDashboardPath("/dashboard/scan/"), true);
    assert.equal(isFirstRunDashboardPath("/dashboard/scan?mode=pay"), true);
    assert.equal(isFirstRunDashboardPath("/dashboard/qr-admission"), true);
    assert.equal(isFirstRunDashboardPath("/dashboard/qr-admission?eventId=evt_1"), true);

    assert.equal(
      incompleteOnboardingRedirectsToGettingStarted({
        ...unfinishedHost,
        pathname: "/dashboard/scan",
      }),
      false
    );
    assert.equal(
      incompleteOnboardingRedirectsToGettingStarted({
        ...unfinishedHost,
        pathname: "/dashboard/qr-admission",
      }),
      false
    );
  });

  it("still sends the rest of the dashboard to getting started", () => {
    for (const pathname of [
      "/dashboard/tickets",
      "/dashboard/ticketing",
      "/dashboard/qr",
      "/dashboard/celepay",
      "/dashboard/scanners",
    ]) {
      assert.equal(isFirstRunDashboardPath(pathname), false, pathname);
      assert.equal(
        incompleteOnboardingRedirectsToGettingStarted({ ...unfinishedHost, pathname }),
        true,
        pathname
      );
    }
  });

  it("keeps setup, events, and the dashboard home available during first run", () => {
    assert.equal(isFirstRunDashboardPath("/dashboard"), true);
    assert.equal(isFirstRunDashboardPath("/dashboard/getting-started"), true);
    assert.equal(isFirstRunDashboardPath("/dashboard/events/create"), true);
    assert.equal(
      incompleteOnboardingRedirectsToGettingStarted({
        ...unfinishedHost,
        pathname: "/dashboard/events/create",
      }),
      false
    );
  });

  it("does not apply the getting-started redirect once onboarding is finished or the account is not a consumer", () => {
    assert.equal(
      incompleteOnboardingRedirectsToGettingStarted({
        pathname: "/dashboard/tickets",
        onboardingCompletedAt: "2026-12-13T00:00:00.000Z",
        isVendor: false,
        accountType: "EVENT_OWNER",
      }),
      false
    );
    assert.equal(
      incompleteOnboardingRedirectsToGettingStarted({
        pathname: "/dashboard/scan",
        onboardingCompletedAt: null,
        isVendor: true,
        accountType: "VENDOR",
      }),
      false
    );
    assert.equal(
      incompleteOnboardingRedirectsToGettingStarted({
        pathname: "/dashboard/scan",
        onboardingCompletedAt: null,
        isVendor: false,
        accountType: null,
      }),
      false
    );
  });

  it("leaves session enforcement and the vendor onboarding redirect in middleware", () => {
    const middleware = readFileSync(join(process.cwd(), "src/middleware.ts"), "utf8");
    assert.match(middleware, /incompleteOnboardingRedirectsToGettingStarted/);
    // Session enforcement now lives in the middleware body so unauthenticated
    // Location headers can use localRedirectBase instead of next-auth's default.
    assert.match(middleware, /requiresSession\(path\) && \(!token \|\| token\.invalid\)/);
    assert.match(middleware, /authorized:\s*\(\)\s*=>\s*true/);
    assert.match(
      middleware,
      /vendorOnboardingIncomplete && path\.startsWith\("\/dashboard"\) && !path\.startsWith\("\/dashboard\/vendor-portal\/signup"\)/
    );
  });
});
