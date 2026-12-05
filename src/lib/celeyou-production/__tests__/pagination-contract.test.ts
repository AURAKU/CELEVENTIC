import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { paginatedResult } from "@/lib/pagination";

/**
 * Regression guard: the API returns `{ items, total, page, limit, pages, hasMore }`.
 * Hub clients once read a non-existent `totalPages`, which rendered "Page 1/undefined"
 * and silently hid/never-disabled pagination controls on several pages.
 */
describe("Production Hub pagination contract", () => {
  it("paginatedResult exposes `pages` (and not `totalPages`)", () => {
    const r = paginatedResult([1, 2], 45, 2, 20) as unknown as Record<string, unknown>;
    assert.equal(r.pages, 3);
    assert.equal(r.hasMore, true);
    assert.equal("totalPages" in r, false);
  });

  it("no Hub client component reads `.totalPages` from an API response", () => {
    const dir = path.join(process.cwd(), "src/components/celeyou-production");
    const offenders: string[] = [];
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".tsx"))) {
      const src = fs.readFileSync(path.join(dir, f), "utf8");
      if (/\.totalPages\b/.test(src)) offenders.push(f);
    }
    assert.deepEqual(offenders, []);
  });
});
