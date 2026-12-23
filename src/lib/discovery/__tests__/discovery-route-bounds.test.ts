import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { PUBLIC_GRID_LIMIT, parsePaginationFromUrl } from "@/lib/pagination";

describe("public discovery route bounds", () => {
  it("caps page size at the public grid limit so ?limit=100 cannot scrape a wider page", () => {
    assert.equal(PUBLIC_GRID_LIMIT, 12);

    const route = readFileSync(new URL("../../../app/api/discovery/route.ts", import.meta.url), "utf8");
    assert.match(
      route,
      /parsePaginationFromUrl\(req\.url,\s*\{\s*limit:\s*PUBLIC_GRID_LIMIT,\s*maxLimit:\s*PUBLIC_GRID_LIMIT,/
    );

    const oversized = parsePaginationFromUrl("https://example.test/api/discovery?page=2&limit=100", {
      limit: PUBLIC_GRID_LIMIT,
      maxLimit: PUBLIC_GRID_LIMIT,
    });
    assert.equal(oversized.page, 2);
    assert.equal(oversized.limit, PUBLIC_GRID_LIMIT);
    assert.equal(oversized.skip, PUBLIC_GRID_LIMIT);

    const defaults = parsePaginationFromUrl("https://example.test/api/discovery", {
      limit: PUBLIC_GRID_LIMIT,
      maxLimit: PUBLIC_GRID_LIMIT,
    });
    assert.equal(defaults.page, 1);
    assert.equal(defaults.limit, PUBLIC_GRID_LIMIT);
    assert.equal(defaults.skip, 0);
  });
});
