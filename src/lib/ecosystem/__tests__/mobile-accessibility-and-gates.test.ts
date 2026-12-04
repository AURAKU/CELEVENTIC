import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ECOSYSTEM_DESIGN_TOKENS } from "@/components/ecosystem/ecosystem-tokens";
import {
  getTimeOfDayGreeting,
  INTELLIGENT_HOME_QUICK_ACTIONS,
  resolvePinnedQuickActions,
} from "@/lib/ecosystem/intelligent-home";

test("Phase 10.1F: Mobile-first design tokens cover 320–1280px viewports and 44–48px touch targets", () => {
  assert.deepEqual(
    [...ECOSYSTEM_DESIGN_TOKENS.acceptedViewportWidthsPx],
    [320, 360, 390, 430, 768, 1024, 1280]
  );
  assert.equal(ECOSYSTEM_DESIGN_TOKENS.touchTargets.minCssPx, 44);
  assert.equal(ECOSYSTEM_DESIGN_TOKENS.touchTargets.preferredCssPx, 48);
});

test("Phase 10.1F: WCAG 2.2 AA accessibility, safe-area, reduced-motion & 320px overflow guards on Phase 10.1 UI components", () => {
  const files = [
    "src/components/layout/mobile-bottom-nav.tsx",
    "src/components/ecosystem/ecosystem-primitives.tsx",
    "src/components/dashboard/intelligent-home-dock.tsx",
    "src/components/ecosystem/universal-scanner-client.tsx",
  ];

  for (const rel of files) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
    assert.ok(src.includes("focus-visible:"), `${rel} must include keyboard focus-visible rings`);
    // Guard against fixed pixel widths >= 320px that would overflow on 320px mobile screens
    assert.ok(
      !/\bw-\[(?:[3-9]\d{2}|[1-9]\d{3})px\]/.test(src),
      `${rel} must not use fixed widths >= 300px that overflow 320px screens`
    );
  }

  const navSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/layout/mobile-bottom-nav.tsx"),
    "utf8"
  );
  assert.ok(navSrc.includes("min-h-[48px]"));
  assert.ok(navSrc.includes("safe-area-inset-bottom"));
  assert.ok(navSrc.includes("motion-reduce:transition-none"));
  assert.ok(navSrc.includes('aria-current={active ? "page" : undefined}'));

  const primSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/ecosystem/ecosystem-primitives.tsx"),
    "utf8"
  );
  assert.ok(primSrc.includes('role="dialog"'));
  assert.ok(primSrc.includes('aria-modal="true"'));
  assert.ok(primSrc.includes('role="alert"'));
  assert.ok(primSrc.includes("motion-reduce:animate-none"));
  assert.ok(primSrc.includes("safe-area-inset-bottom"));
});

test("Phase 10.1F: Intelligent Home greeting and configurable quick-action pinning work cleanly", () => {
  assert.equal(getTimeOfDayGreeting(9), "Good morning");
  assert.equal(getTimeOfDayGreeting(14), "Good afternoon");
  assert.equal(getTimeOfDayGreeting(20), "Good evening");

  const defaultPinned = resolvePinnedQuickActions(null);
  assert.ok(defaultPinned.length >= 4);
  assert.ok(defaultPinned.some((a) => a.href === "/dashboard/scan"));

  const custom = resolvePinnedQuickActions(["scan-qr", "studio"]);
  assert.deepEqual(
    custom.map((a) => a.id),
    ["scan-qr", "studio"]
  );
  assert.ok(INTELLIGENT_HOME_QUICK_ACTIONS.length >= 8);
});
