import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const files = [
  "src/app/api/creators/me/route.ts",
  "src/app/api/creators/earnings/route.ts",
  "src/app/api/creators/templates/[id]/submit/route.ts",
  "src/app/api/creators/templates/[id]/pricing/route.ts",
  "src/app/api/sellers/earnings/route.ts",
  "src/app/api/sellers/roles/route.ts",
  "src/app/api/admin/creators/route.ts",
  "src/app/api/admin/creators/submissions/route.ts",
  "src/app/api/admin/creators/agreements/route.ts",
  "src/app/api/admin/creators/sales/route.ts",
  "src/app/api/admin/sellers/route.ts",
];

test("creator APIs require a session and admin routes use requireAdminSession", () => {
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    if (file.includes("/admin/")) {
      assert.match(src, /requireAdminSession/);
    } else {
      assert.match(src, /getServerSession|Unauthorized/);
    }
  }
});
