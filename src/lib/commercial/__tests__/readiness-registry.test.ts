import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  COMMERCIAL_READINESS_REGISTRY,
  COMMERCIAL_READINESS_STATUSES,
  summarizeCommercialReadiness,
} from "@/lib/commercial/readiness-registry";

describe("commercial readiness registry", () => {
  it("uses only the mandated statuses and never marks production verified", () => {
    for (const row of COMMERCIAL_READINESS_REGISTRY) {
      assert.ok(COMMERCIAL_READINESS_STATUSES.includes(row.implementationStatus), row.featureName);
      assert.ok(COMMERCIAL_READINESS_STATUSES.includes(row.verificationStatus), row.featureName);
      assert.notEqual(row.implementationStatus, "PRODUCTION VERIFIED");
      assert.notEqual(row.verificationStatus, "PRODUCTION VERIFIED");
      assert.notEqual(row.implementationStatus, "RELEASE CANDIDATE");
    }
  });

  it("derives counts from rows and keeps commercial availability at zero", () => {
    const summaries = summarizeCommercialReadiness();
    assert.equal(summaries.length, 3);
    for (const summary of summaries) {
      const scoped = COMMERCIAL_READINESS_REGISTRY.filter((row) => row.productOwner === summary.product);
      assert.equal(summary.totalScopedFeatures, scoped.length);
      assert.equal(summary.commerciallyAvailableFeatures, 0);
      assert.equal(summary.releaseCandidateIdentity, null);
      assert.equal(summary.productionReadiness, "not_ready");
    }
  });

  it("admin route stays least privilege", () => {
    const src = readFileSync(
      path.join(process.cwd(), "src/app/api/admin/commercial-readiness/route.ts"),
      "utf8"
    );
    assert.match(src, /requireAdminSession/);
    assert.match(src, /unrestrictedPrivateMessages: false/);
    assert.match(src, /biometricTemplates: false/);
    assert.match(src, /financialSecrets: false/);
    assert.match(src, /liveMoneyEnabled: false/);
  });
});
