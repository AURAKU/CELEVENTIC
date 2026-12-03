import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Permission } from "@/lib/rbac/types";
import {
  ALL_PRODUCTION_PERMISSIONS,
  hasProductionPermission,
  resolveEffectiveProductionPermissions,
} from "@/lib/celeyou-production/permissions";
import {
  PRODUCTION_ERROR_CATALOG,
  PRODUCTION_ERROR_CODES,
  ProductionHubError,
  redactSensitiveDiagnosticData,
  toProductionErrorPayload,
} from "@/lib/celeyou-production/errors";
import {
  assertCardCanBeMarkedProduced,
  assertCardEligibleForDispatch,
  assertCardLifecycleTransition,
  assertJobTransition,
  canTransitionCardLifecycle,
  canTransitionJobStatus,
} from "@/lib/celeyou-production/state-machine";
import {
  assertApprovedProductionNfcUrl,
  buildApprovedPhysicalNfcUrl,
  generateCommandNonce,
  generatePhysicalCardPublicToken,
  generateProductionSerialNumber,
  signCommandEnvelope,
  verifyCommandEnvelope,
} from "@/lib/celeyou-production/tokens";
import { isReservedCeleYouShareToken } from "@/lib/digital-business-card/share-identity";

describe("Phase 1: Production Hub RBAC & Permissions", () => {
  it("grants SUPER_ADMIN all 23 production permissions", () => {
    const perms = resolveEffectiveProductionPermissions({ userRole: "SUPER_ADMIN" });
    assert.equal(perms.size, ALL_PRODUCTION_PERMISSIONS.length);
    assert.ok(perms.has(Permission.PRODUCTION_NFC_LOCK));
    assert.ok(perms.has(Permission.PRODUCTION_CARD_REASSIGN));
  });

  it("denies non-admin platform roles every production permission", () => {
    for (const role of ["ORGANIZER", "VENDOR", "GUEST", "STAFF", "AGENCY", "VENUE_OWNER"] as const) {
      const perms = resolveEffectiveProductionPermissions({ userRole: role });
      assert.equal(perms.size, 0, `${role} must have zero production permissions`);
    }
  });

  it("enforces operational role assignments for ADMIN users", () => {
    const auditorPerms = resolveEffectiveProductionPermissions({
      userRole: "ADMIN",
      assignments: [{ operationalRole: "AUDITOR", isActive: true }],
    });
    assert.ok(auditorPerms.has(Permission.PRODUCTION_VIEW));
    assert.ok(auditorPerms.has(Permission.PRODUCTION_AUDIT_VIEW));
    assert.equal(auditorPerms.has(Permission.PRODUCTION_NFC_WRITE), false);
    assert.equal(auditorPerms.has(Permission.PRODUCTION_QUALITY_APPROVE), false);
  });

  it("blocks irreversible NFC lock from baseline ADMIN without TechnicalAdmin/SuperAdmin assignment", () => {
    assert.equal(
      hasProductionPermission({ userRole: "ADMIN", assignments: [] }, Permission.PRODUCTION_NFC_LOCK),
      false
    );
    assert.equal(
      hasProductionPermission(
        { userRole: "ADMIN", assignments: [{ operationalRole: "TECHNICAL_ADMIN" }] },
        Permission.PRODUCTION_NFC_LOCK
      ),
      true
    );
  });

  it("honors explicit deniedPermissions overrides", () => {
    const perms = resolveEffectiveProductionPermissions({
      userRole: "ADMIN",
      assignments: [
        {
          operationalRole: "PRODUCTION_MANAGER",
          deniedPermissions: [Permission.PRODUCTION_CARD_REASSIGN],
        },
      ],
    });
    assert.equal(perms.has(Permission.PRODUCTION_CARD_REASSIGN), false);
    assert.ok(perms.has(Permission.PRODUCTION_NFC_WRITE));
  });
});

describe("Phase 1: State Machines & Verification Gates", () => {
  it("prevents invalid job transitions and allows valid manufacturing flow", () => {
    assert.equal(canTransitionJobStatus("QUEUED", "CLAIMED"), true);
    assert.equal(canTransitionJobStatus("ENCODING", "ENCODED"), true);
    assert.equal(canTransitionJobStatus("QUEUED", "COMPLETED"), false);
    assert.throws(() => assertJobTransition("QUEUED", "COMPLETED"), /Invalid production job transition/);
  });

  it("requires explicit verification before marking a physical card produced/active", () => {
    assert.throws(
      () => assertCardCanBeMarkedProduced({ encodingStatus: "WRITTEN_UNVERIFIED", verificationStatus: "UNVERIFIED" }),
      /cannot become PRODUCED/
    );
    assert.doesNotThrow(() =>
      assertCardCanBeMarkedProduced({ encodingStatus: "VERIFIED", verificationStatus: "AUTO_VERIFIED" })
    );
    assert.doesNotThrow(() =>
      assertCardCanBeMarkedProduced({ encodingStatus: "VERIFIED", verificationStatus: "OPERATOR_ATTESTED" })
    );
  });

  it("blocks packaging/dispatch for failed, quarantined, stolen, or unverified cards", () => {
    assert.throws(
      () =>
        assertCardEligibleForDispatch({
          lifecycleStatus: "PRODUCED",
          qualityStatus: "QUARANTINED",
          verificationStatus: "AUTO_VERIFIED",
        }),
      /Quality Control/
    );
    assert.throws(
      () =>
        assertCardEligibleForDispatch({
          lifecycleStatus: "STOLEN",
          qualityStatus: "PASSED",
          verificationStatus: "AUTO_VERIFIED",
        }),
      /STOLEN/
    );
    assert.doesNotThrow(() =>
      assertCardEligibleForDispatch({
        lifecycleStatus: "PRODUCED",
        qualityStatus: "PASSED",
        verificationStatus: "AUTO_VERIFIED",
      })
    );
  });

  it("enforces card lifecycle transitions and prevents retired resurrection", () => {
    assert.equal(canTransitionCardLifecycle("ACTIVE", "STOLEN"), true);
    assert.equal(canTransitionCardLifecycle("STOLEN", "ACTIVE"), false);
    assert.equal(canTransitionCardLifecycle("REPLACED", "ACTIVE"), false);
    assert.throws(() => assertCardLifecycleTransition("RETIRED", "ACTIVE"));
  });
});

describe("Phase 1: Error Normalization & Secret Redaction", () => {
  it("defines complete metadata for all 28 standardized error codes", () => {
    assert.equal(PRODUCTION_ERROR_CODES.length, 28);
    for (const code of PRODUCTION_ERROR_CODES) {
      const meta = PRODUCTION_ERROR_CATALOG[code];
      assert.ok(meta.message.length > 10);
      assert.ok(meta.recoveryGuidance.length > 10);
      assert.equal(typeof meta.retryEligible, "boolean");
    }
    const err = new ProductionHubError("WRITE_OUTCOME_UNKNOWN", undefined, { operationRef: "op_123" });
    const payload = toProductionErrorPayload(err, "corr_1");
    assert.equal(payload.status, 409);
    assert.equal(payload.body.code, "WRITE_OUTCOME_UNKNOWN");
    assert.equal(payload.body.retryEligible, false);
    assert.equal(payload.body.operationRef, "op_123");
  });

  it("redacts secrets, authorization headers, and raw tokens from diagnostic exports", () => {
    const cleaned = redactSensitiveDiagnosticData({
      authorization: "Bearer secret_abc_123",
      credentialHash: "deadbeef",
      nested: { pairingToken: "pairing_supersecretvalue", note: "Bearer abcdefghij" },
      safeModel: "ACR1252U",
    });
    assert.equal(cleaned.authorization, "[REDACTED]");
    assert.equal(cleaned.credentialHash, "[REDACTED]");
    assert.equal(cleaned.nested.pairingToken, "[REDACTED]");
    assert.equal(cleaned.nested.note, "Bearer [REDACTED]");
    assert.equal(cleaned.safeModel, "ACR1252U");
  });
});

describe("Phase 1: Physical Tokens, Destination Allowlist & Signed Commands", () => {
  it("generates high-entropy non-reserved physical tokens and serial numbers", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 25; i += 1) {
      const tok = generatePhysicalCardPublicToken();
      assert.ok(tok.length >= 20);
      assert.equal(isReservedCeleYouShareToken(tok), false);
      assert.equal(seen.has(tok), false);
      seen.add(tok);
    }
    const serial = generateProductionSerialNumber(new Date("2026-12-03T00:00:00Z"));
    assert.match(serial, /^CY-PRD-20261203-[0-9A-F]{8}$/);
  });

  it("enforces approved HTTPS /n/{token} destination and blocks malicious/open redirects", () => {
    const tok = generatePhysicalCardPublicToken();
    const url = buildApprovedPhysicalNfcUrl(tok);
    assert.equal(url, `https://www.celeventic.com/n/${tok}`);
    assert.doesNotThrow(() => assertApprovedProductionNfcUrl(url));

    for (const bad of [
      "https://evil.example.com/n/abc123",
      "http://www.celeventic.com/n/abc123",
      "https://www.celeventic.com/u/alice",
      "https://www.celeventic.com/n/demo",
      "javascript:alert(1)",
      "https://www.celeventic.com/n/abc?next=https://evil.com",
    ]) {
      assert.throws(() => assertApprovedProductionNfcUrl(bad), /DESTINATION_INVALID|Celeventic|permanent/);
    }
  });

  it("signs and verifies command envelopes and rejects tampered or expired commands", () => {
    const envelope = {
      commandId: "cmd_1",
      workstationId: "ws_1",
      jobId: "job_1",
      physicalCardId: "pc_1",
      operation: "WRITE",
      expectedUrl: "https://www.celeventic.com/n/token1234567890123456",
      nonce: generateCommandNonce(),
      expiresAtIso: new Date(Date.now() + 60_000).toISOString(),
    };
    const sig = signCommandEnvelope(envelope, "test-secret");
    assert.deepEqual(verifyCommandEnvelope(envelope, sig, { secretOverride: "test-secret" }), { ok: true });

    const tampered = { ...envelope, expectedUrl: "https://evil.example/n/abc" };
    assert.deepEqual(verifyCommandEnvelope(tampered, sig, { secretOverride: "test-secret" }), {
      ok: false,
      reason: "INVALID_SIGNATURE",
    });

    const expired = { ...envelope, expiresAtIso: new Date(Date.now() - 1000).toISOString() };
    const expiredSig = signCommandEnvelope(expired, "test-secret");
    assert.deepEqual(verifyCommandEnvelope(expired, expiredSig, { secretOverride: "test-secret" }), {
      ok: false,
      reason: "EXPIRED",
    });
  });
});
