import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const appRoot = join(process.cwd(), "src/app");

describe("robots and sitemap modules", () => {
  it("robots disallows private workspaces and token routes", () => {
    const source = readFileSync(join(appRoot, "robots.ts"), "utf8");
    assert.match(source, /\/dashboard/);
    assert.match(source, /\/admin/);
    assert.match(source, /\/invite\//);
    assert.match(source, /sitemap\.xml/);
  });

  it("sitemap uses centralized public path helper", () => {
    const source = readFileSync(join(appRoot, "sitemap.ts"), "utf8");
    assert.match(source, /getPublicSitemapEntries/);
    assert.match(source, /lastModified/);
  });
});