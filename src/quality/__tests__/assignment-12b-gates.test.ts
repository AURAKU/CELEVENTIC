import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();
const docs = join(root, "docs/engineering/assignment-12b");

const DELIVERABLES = [
  "ASSIGNMENT_12B_CONSTITUTION.md",
  "README.md",
  "01-UNIFIED-SYSTEM-ARCHITECTURE.md",
  "02-EXISTING-DATA-PRESERVATION-REGISTER.md",
  "03-DATABASE-MIGRATION-COMPATIBILITY-POLICY.md",
  "04-FRONTEND-BACKEND-CONNECTIVITY-MATRIX.md",
  "05-API-REGISTRY.md",
  "06-ADMINISTRATIVE-CAPABILITY-REGISTRY.md",
  "07-CENTRALIZED-CONFIGURATION-REGISTRY.md",
  "08-ADMINISTRATIVE-ROLE-PERMISSION-MATRIX.md",
  "09-SHARED-SERVICE-RESPONSIBILITY-REGISTRY.md",
  "10-DATA-INTEGRITY-RECONCILIATION.md",
  "11-BACKWARD-COMPATIBILITY-TEST-SUITE.md",
  "12-ADMINISTRATIVE-ACCEPTANCE-SUITE.md",
  "13-CONFIGURATION-PUBLISHING-ROLLBACK.md",
  "14-PRODUCTION-MONITORING-RECOVERY.md",
  "15-OUTSTANDING-DEFECTS-DEPENDENCY-REGISTER.md",
];

const RELEASE_BLOCKERS = [
  "Unexplained customer data loss",
  "Broken existing permanent links",
  "Disconnected operational frontend features",
  "Unauthorized administrative capabilities",
  "Uncontrolled financial changes",
  "Unreviewed destructive database migrations",
  "Misleading functionality claims",
  "Unresolved critical security defects",
];

function read(path: string): string {
  return readFileSync(path, "utf8");
}

describe("assignment 12b permanent gates", () => {
  it("keeps the founder constitution and fifteen deliverables in the repository", () => {
    for (const file of DELIVERABLES) {
      const path = join(docs, file);
      assert.equal(existsSync(path), true, `missing ${file}`);
      assert.ok(read(path).trim().length > 80, `${file} is too short to be evidence`);
    }
  });

  it("records machine inventories that match the current route census", () => {
    const inventory = JSON.parse(
      read(join(root, "src/quality/route-inventory.json"))
    ) as { summary: { pages: number; handlers: number; verified: number } };
    const platform = JSON.parse(
      read(join(root, "artifacts/assignment-12b/inventory/platform-inventory.json"))
    ) as { pages: number; handlers: number; apiHandlers: number; adminPages: number };
    const api = JSON.parse(
      read(join(root, "artifacts/assignment-12b/inventory/api-registry.json"))
    ) as { handlers: unknown[] };
    const frontend = JSON.parse(
      read(join(root, "artifacts/assignment-12b/inventory/frontend-surfaces.json"))
    ) as { pages: unknown[] };

    assert.equal(inventory.summary.pages, 233);
    assert.equal(inventory.summary.handlers, 604);
    assert.equal(inventory.summary.verified, 0);
    assert.equal(platform.pages, inventory.summary.pages);
    assert.equal(platform.handlers, inventory.summary.handlers);
    assert.equal(platform.apiHandlers, 600);
    assert.equal(platform.adminPages, 56);
    assert.equal(api.handlers.length, inventory.summary.handlers);
    assert.equal(frontend.pages.length, inventory.summary.pages);
  });

  it("refuses to treat inventory as commercial completion", () => {
    const readme = read(join(docs, "README.md"));
    assert.match(readme, /NOT COMPLETE/);
    assert.doesNotMatch(readme, /COMMERCIAL COMPLETE/);
    assert.match(read(join(docs, "07-CENTRALIZED-CONFIGURATION-REGISTRY.md")), /NOT IMPLEMENTED/);
    assert.match(read(join(docs, "13-CONFIGURATION-PUBLISHING-ROLLBACK.md")), /NOT IMPLEMENTED/);
    assert.match(read(join(docs, "15-OUTSTANDING-DEFECTS-DEPENDENCY-REGISTER.md")), /D12B-01/);
  });

  it("integrates the permanent release gates into engineering instructions and CI", () => {
    const agents = read(join(root, "AGENTS.md"));
    const standards = read(join(root, "docs/engineering/CELE_FUNCTIONAL_CONSOLIDATION_STANDARDS.md"));
    const rule = read(join(root, ".cursor/rules/cele-assignment-12b.mdc"));
    const ci = read(join(root, ".github/workflows/ci.yml"));
    const pkg = read(join(root, "package.json"));

    for (const source of [agents, standards, rule]) {
      assert.match(source, /Assignment 12B/);
      for (const blocker of RELEASE_BLOCKERS) {
        assert.match(source, new RegExp(blocker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      }
    }

    assert.match(ci, /test:assignment-12b/);
    assert.match(pkg, /"test:assignment-12b"/);
    assert.match(ci, /deploy=false/);
  });
});
