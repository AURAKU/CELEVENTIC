import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

describe("LocaleDock placement — never cover public heroes", () => {
  it("floats bottom-left, not top-right, and hides when chrome already has prefs", () => {
    const dock = read("src/components/i18n/locale-dock.tsx");
    assert.equal(dock.includes("top-[max(1rem,env(safe-area-inset-top))]"), false);
    assert.equal(dock.includes("right-[max(1rem,env(safe-area-inset-right))]"), false);
    assert.match(dock, /left-\[max\(1rem,env\(safe-area-inset-left\)\)\]/);
    assert.match(dock, /bottom-\[max\(1rem,env\(safe-area-inset-bottom\)/);
    assert.match(dock, /panelPlacement="above"/);
    assert.match(dock, /chrome=\{false\}/);

    const css = read("src/app/globals.css");
    assert.match(css, /body:has\(\[data-celeventic-prefs\]\) \.celeventic-locale-dock/);
    assert.match(css, /display:\s*none/);
    assert.match(css, /--locale-dock-clearance-home/);
    assert.match(css, /--locale-dock-clearance-cookie/);
  });

  it("keeps language + currency in existing header / dashboard chrome", () => {
    const header = read("src/components/layout/header.tsx");
    assert.match(header, /<PreferencesMenu compact iconOnly chrome panelPlacement="below"/);
    assert.match(header, /<PreferencesMenu compact \/>/);

    const topbar = read("src/components/layout/dashboard-topbar.tsx");
    assert.match(topbar, /<PreferencesMenu compact iconOnly chrome panelPlacement="below" \/>/);
    assert.equal(/hidden sm:inline-flex[\s\S]{0,80}<PreferencesMenu/.test(topbar), false);

    const admin = read("src/components/layout/admin-shell.tsx");
    assert.match(admin, /<PreferencesMenu compact \/>/);

    const eventSite = read("src/app/e/[slug]/page.tsx");
    assert.match(eventSite, /<PreferencesMenu compact iconOnly chrome panelPlacement="below" \/>/);
  });

  it("does not mount a second floating preferences toolbar", () => {
    const providers = read("src/components/providers.tsx");
    assert.match(providers, /<LocaleDock \/>/);
    assert.equal(providers.includes("GlobalPreferences"), false);
  });
});
