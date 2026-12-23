import test from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import crypto from "node:crypto";

import {
  encrypt,
  decrypt,
  encryptForDomain,
  decryptForDomain,
  hashBackupCode,
  isHashedBackupCode,
  verifyBackupCode,
} from "@/lib/encryption";
import { ECOSYSTEM_PRODUCTS, getEcosystemProduct } from "@/lib/ecosystem/brand-registry";
import {
  getEcosystemFeatureSnapshot,
  isEcosystemFeatureEnabled,
} from "@/lib/ecosystem/feature-flags";
import {
  createPublicProfileReturnToken,
  evaluateDomainAccess,
  verifyPublicProfileReturnToken,
} from "@/lib/ecosystem/identity-contracts";
import {
  buildCursorPage,
  clampCursorLimit,
  decodeCursor,
  encodeCursor,
} from "@/lib/ecosystem/cursor-pagination";
import {
  QR_NAMESPACE_POLICIES,
  parseEcosystemQrPayload,
  qrNamespaceMayAuthorizeDebit,
} from "@/lib/ecosystem/qr-namespaces";
import {
  DEFAULT_ECOSYSTEM_PRICING_RULES,
  evaluateTransferFee,
  validateBalancedJournalEntry,
} from "@/lib/ecosystem/financial-contracts";
import {
  AccountScopedLocationCache,
  buildPassiveNtag213Manifest,
  classifyLocationFreshness,
} from "@/lib/ecosystem/device-capabilities";
import {
  detectFileSignature,
  isMediaScanDeliverable,
  mintPrivateMediaToken,
  validatePrivateMediaUpload,
  verifyPrivateMediaToken,
} from "@/lib/ecosystem/private-media";
import {
  encryptPayoutDestination,
  decryptPayoutDestination,
} from "@/services/gifts/gift-withdrawal.service";

test("Domain-separated HKDF AES-256-GCM encryption enforces domain isolation, key rotation, and legacy v1 compatibility", () => {
  const prevKey = process.env.ENCRYPTION_KEY;
  const prevOldKey = process.env.ENCRYPTION_KEY_PREVIOUS;
  const prevVer = process.env.ENCRYPTION_KEY_VERSION;
  try {
    process.env.ENCRYPTION_KEY = "phase1-test-master-key-hex-material-0001";
    delete process.env.ENCRYPTION_KEY_PREVIOUS;
    process.env.ENCRYPTION_KEY_VERSION = "1";

    const secret = "payout:+255712345678:TZS";
    const ct = encryptForDomain("payouts", secret);
    assert.ok(ct.startsWith("v2:1:"), "should emit v2 versioned envelope");
    assert.equal(decryptForDomain("payouts", ct), secret);

    // Cross-domain decryption MUST fail due to distinct HKDF subkey & AAD binding
    assert.throws(() => decryptForDomain("messaging", ct));

    // Tampered ciphertext MUST fail GCM authentication
    const parts = ct.split(":");
    const tampered = [...parts.slice(0, 4), Buffer.from("tampered").toString("base64url")].join(":");
    assert.throws(() => decryptForDomain("payouts", tampered));

    // Key rotation: rotate ENCRYPTION_KEY while keeping old key in ENCRYPTION_KEY_PREVIOUS
    process.env.ENCRYPTION_KEY_PREVIOUS = "phase1-test-master-key-hex-material-0001";
    process.env.ENCRYPTION_KEY = "phase1-rotated-master-key-material-0002";
    process.env.ENCRYPTION_KEY_VERSION = "2";
    assert.equal(decryptForDomain("payouts", ct), secret, "must decrypt v1 key via ENCRYPTION_KEY_PREVIOUS");
    const ctV2 = encryptForDomain("payouts", secret);
    assert.ok(ctV2.startsWith("v2:2:"));
    assert.equal(decryptForDomain("payouts", ctV2), secret);

    // Standard encrypt/decrypt round-trip
    const rt = encrypt("oauth-refresh-secret");
    assert.equal(decrypt(rt), "oauth-refresh-secret");

    // Legacy v1 compatibility for default secrets domain
    const legacyKey = crypto.createHash("sha256").update(process.env.ENCRYPTION_KEY!).digest();
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv("aes-256-gcm", legacyKey, iv);
    const legacyEnc = Buffer.concat([cipher.update("legacy-token", "utf8"), cipher.final()]);
    const legacyPayload = `${iv.toString("hex")}:${cipher.getAuthTag().toString("hex")}:${legacyEnc.toString("hex")}`;
    assert.equal(decrypt(legacyPayload), "legacy-token");

    // Gift payout destination uses real authenticated encryption (not plain base64url)
    const destPayload = { phoneNumber: "+255700111222", provider: "M-Pesa" };
    const encDest = encryptPayoutDestination(destPayload);
    assert.ok(encDest.startsWith("v2:"));
    assert.ok(!encDest.includes("255700111222"));
    assert.deepEqual(decryptPayoutDestination(encDest), destPayload);

    // Legacy base64url destination remains readable
    const legacyDest = Buffer.from(JSON.stringify({ v: 1, payload: destPayload }), "utf8").toString("base64url");
    assert.deepEqual(decryptPayoutDestination(legacyDest), destPayload);
  } finally {
    if (prevKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = prevKey;
    if (prevOldKey === undefined) delete process.env.ENCRYPTION_KEY_PREVIOUS;
    else process.env.ENCRYPTION_KEY_PREVIOUS = prevOldKey;
    if (prevVer === undefined) delete process.env.ENCRYPTION_KEY_VERSION;
    else process.env.ENCRYPTION_KEY_VERSION = prevVer;
  }
});

test("2FA backup codes use salted scrypt hashing while supporting legacy plaintext verification", () => {
  const hashed = hashBackupCode("ABCD-1234");
  assert.ok(isHashedBackupCode(hashed));
  assert.ok(!hashed.includes("ABCD-1234"));
  assert.equal(verifyBackupCode("ABCD-1234", hashed), true);
  assert.equal(verifyBackupCode("WRONG999", hashed), false);
  // Legacy plaintext compatibility
  assert.equal(verifyBackupCode("LEGACY99", "LEGACY99"), true);
});

test("Product-brand registry covers all 15 ecosystem domains, marks working names, and CeleMe preserves internal celeconnect namespace", () => {
  assert.equal(ECOSYSTEM_PRODUCTS.length, 15);
  const celeme = getEcosystemProduct("celeme");
  assert.equal(celeme.displayName, "CeleMe");
  assert.equal(celeme.internalNamespace, "celeconnect");
  assert.equal(getEcosystemProduct("celeyou-connect").displayName, "CeleYou Connect");
  assert.equal(getEcosystemProduct("celefind").serviceDomain, "location");
  assert.equal(getEcosystemProduct("celeid").displayName, "CeleID");
  assert.equal(getEcosystemProduct("celeai").displayName, "CelePocket");
  assert.equal(getEcosystemProduct("celeai").isWorkingName, false);
  assert.equal(getEcosystemProduct("celeai").internalNamespace, "celeai");
  assert.equal(getEcosystemProduct("celerewards").isWorkingName, true);
});

test("Live real-money feature flags fail closed without explicit regulatory clearance", () => {
  const prevWallet = process.env.ECOSYSTEM_FF_LIVE_WALLET;
  const prevClearance = process.env.ECOSYSTEM_REGULATORY_LIVE_CLEARANCE;
  try {
    process.env.ECOSYSTEM_FF_LIVE_WALLET = "true";
    delete process.env.ECOSYSTEM_REGULATORY_LIVE_CLEARANCE;
    assert.equal(isEcosystemFeatureEnabled("liveWallet"), false);
    assert.equal(isEcosystemFeatureEnabled("liveInternalTransfers"), false);

    const snap = getEcosystemFeatureSnapshot();
    assert.equal(snap.liveWallet, false);
    assert.equal(snap.liveMerchantCollections, false);
  } finally {
    if (prevWallet === undefined) delete process.env.ECOSYSTEM_FF_LIVE_WALLET;
    else process.env.ECOSYSTEM_FF_LIVE_WALLET = prevWallet;
    if (prevClearance === undefined) delete process.env.ECOSYSTEM_REGULATORY_LIVE_CLEARANCE;
    else process.env.ECOSYSTEM_REGULATORY_LIVE_CLEARANCE = prevClearance;
  }
});

test("Shared identity domain access denies cross-user access and blocks unrestricted admin reads of private domains", () => {
  const ownerActor = {
    userId: "user_a",
    role: "ORGANIZER" as const,
    status: "ACTIVE" as const,
    verifiedLevel: "EMAIL_OR_PHONE_VERIFIED" as const,
    twoFactorEnabled: true,
    scopes: [] as const,
  };
  const otherActor = { ...ownerActor, userId: "user_b" };
  const superAdmin = { ...ownerActor, userId: "admin_1", role: "SUPER_ADMIN" as const };

  // Resource owner allowed
  assert.equal(
    evaluateDomainAccess({
      actor: ownerActor,
      domain: "messaging",
      action: "read",
      resourceOwnerUserId: "user_a",
    }).allowed,
    true
  );

  // Another user denied (IDOR / BOLA protection)
  assert.equal(
    evaluateDomainAccess({
      actor: otherActor,
      domain: "messaging",
      action: "read",
      resourceOwnerUserId: "user_a",
    }).allowed,
    false
  );

  // Unrestricted SUPER_ADMIN denied on private messaging, location, and financial domains
  for (const domain of ["messaging", "location", "financial"] as const) {
    const adminRead = evaluateDomainAccess({
      actor: superAdmin,
      domain,
      action: "read",
      resourceOwnerUserId: "user_a",
    });
    assert.equal(adminRead.allowed, false, `SUPER_ADMIN must not have unrestricted read on ${domain}`);

    const adminInspectNoApproval = evaluateDomainAccess({
      actor: superAdmin,
      domain,
      action: "admin_inspect",
      resourceOwnerUserId: "user_a",
    });
    assert.equal(adminInspectNoApproval.allowed, false);
  }

  // Audited exceptional approval allowed for admin_inspect
  const breakGlass = evaluateDomainAccess({
    actor: superAdmin,
    domain: "messaging",
    action: "admin_inspect",
    resourceOwnerUserId: "user_a",
    hasAuditedExceptionalApproval: true,
  });
  assert.equal(breakGlass.allowed, true);
});

test("Public profile unauthenticated return-flow token is tamper-proof and expires cleanly", () => {
  const now = 1_700_000_000_000;
  const token = createPublicProfileReturnToken(
    { recipientUsername: "amina-k", action: "message" },
    120,
    now
  );
  const verified = verifyPublicProfileReturnToken(token, now + 30_000);
  assert.equal(verified.valid, true);
  if (verified.valid) {
    assert.equal(verified.intent.recipientUsername, "amina-k");
    assert.equal(verified.intent.action, "message");
  }

  // Expired check
  const expired = verifyPublicProfileReturnToken(token, now + 180_000);
  assert.equal(expired.valid, false);

  // Tamper check
  const tampered = verifyPublicProfileReturnToken(token + "x", now + 30_000);
  assert.equal(tampered.valid, false);
});

test("Bounded cursor pagination encodes, validates integrity, rejects tampering, and clamps limits", () => {
  assert.equal(clampCursorLimit(9999), 100);
  assert.equal(clampCursorLimit(-5), 1);

  const c = encodeCursor({ kind: "ts_id", ts: "2026-12-04T12:00:00Z", id: "msg_123" });
  const d = decodeCursor(c);
  assert.deepEqual(d, { kind: "ts_id", ts: "2026-12-04T12:00:00Z", id: "msg_123" });
  assert.equal(decodeCursor(c.slice(0, -2) + "aa"), null);

  const page = buildCursorPage(
    [
      { id: "1", createdAt: "2026-12-04T01:00:00Z" },
      { id: "2", createdAt: "2026-12-04T02:00:00Z" },
      { id: "3", createdAt: "2026-12-04T03:00:00Z" },
    ],
    2,
    (x) => ({ kind: "ts_id", ts: x.createdAt, id: x.id })
  );
  assert.equal(page.items.length, 2);
  assert.equal(page.hasMore, true);
  assert.ok(page.nextCursor);
});

test("All 11 QR namespaces are enforced and only short-lived dynamic_pay can authorize debits", () => {
  assert.equal(Object.keys(QR_NAMESPACE_POLICIES).length, 11);
  assert.equal(qrNamespaceMayAuthorizeDebit("personal_receive"), false);
  assert.equal(qrNamespaceMayAuthorizeDebit("merchant_receive"), false);
  assert.equal(qrNamespaceMayAuthorizeDebit("celeyou_profile"), false);
  assert.equal(qrNamespaceMayAuthorizeDebit("device_recovery"), false);
  assert.equal(qrNamespaceMayAuthorizeDebit("dynamic_pay"), true);
  assert.equal(QR_NAMESPACE_POLICIES.dynamic_pay.maxTtlSeconds, 60);

  const parsedReceive = parseEcosystemQrPayload("cele://v1/pay-receive/usr_42_abc");
  assert.equal(parsedReceive.valid, true);
  if (parsedReceive.valid) {
    assert.equal(parsedReceive.namespace, "personal_receive");
    assert.equal(parsedReceive.policy.mayInitiateDebitSession, false);
  }

  const unsafe = parseEcosystemQrPayload("javascript:alert(1)");
  assert.equal(unsafe.valid, false);
  const evilHost = parseEcosystemQrPayload("https://evil.example/pay/r/usr_42");
  assert.equal(evilHost.valid, false);
});

test("Double-entry financial ledger rejects imbalanced or cross-currency entries and evaluates zero-fee rules cleanly", () => {
  const valid = validateBalancedJournalEntry({
    idempotencyKey: "tx_001",
    currency: "GHS",
    mode: "SANDBOX",
    reference: "p2p_1",
    lines: [
      { accountId: "acct_sender", direction: "DEBIT", amountMinor: BigInt(50000), currency: "GHS" },
      { accountId: "acct_recv", direction: "CREDIT", amountMinor: BigInt(50000), currency: "GHS" },
    ],
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.totalDebitsMinor, BigInt(50000));

  const imbalanced = validateBalancedJournalEntry({
    idempotencyKey: "tx_002",
    currency: "GHS",
    mode: "SANDBOX",
    reference: "p2p_2",
    lines: [
      { accountId: "acct_sender", direction: "DEBIT", amountMinor: BigInt(50000), currency: "GHS" },
      { accountId: "acct_recv", direction: "CREDIT", amountMinor: BigInt(49900), currency: "GHS" },
    ],
  });
  assert.equal(imbalanced.valid, false);

  const crossCurrency = validateBalancedJournalEntry({
    idempotencyKey: "tx_003",
    currency: "GHS",
    mode: "SANDBOX",
    reference: "p2p_3",
    lines: [
      { accountId: "acct_sender", direction: "DEBIT", amountMinor: BigInt(50000), currency: "GHS" },
      { accountId: "acct_recv", direction: "CREDIT", amountMinor: BigInt(50000), currency: "USD" },
    ],
  });
  assert.equal(crossCurrency.valid, false);

  const internalQuote = evaluateTransferFee(BigInt(100000), DEFAULT_ECOSYSTEM_PRICING_RULES.INTERNAL_P2P);
  assert.equal(internalQuote.platformFeeMinor, BigInt(0));
  assert.equal(internalQuote.disclosedExternalFeeMinor, BigInt(0));
  assert.equal(internalQuote.totalDebitMinor, BigInt(100000));

  const externalQuote = evaluateTransferFee(
    BigInt(100000),
    DEFAULT_ECOSYSTEM_PRICING_RULES.EXTERNAL_MOMO_WITHDRAWAL
  );
  assert.equal(externalQuote.platformFeeMinor, BigInt(100));
  assert.equal(externalQuote.disclosedExternalFeeMinor, BigInt(1000));
  assert.equal(externalQuote.totalDebitMinor, BigInt(101100));
});

test("CeleFind passive NTAG213 manifest never simulates tracking and location cache enforces expiry and logout purge", () => {
  const manifest = buildPassiveNtag213Manifest("CELEYOU_CARD", true);
  assert.equal(manifest.gps, "UNSUPPORTED");
  assert.equal(manifest.bleNearbyDiscovery, "UNSUPPORTED");
  assert.equal(manifest.appleFindMy, "UNSUPPORTED");
  assert.equal(manifest.googleFindHub, "UNSUPPORTED");
  assert.equal(manifest.passiveNfc, "VERIFIED");

  assert.equal(classifyLocationFreshness(null), "UNAVAILABLE");
  assert.equal(
    classifyLocationFreshness({
      source: "VOLUNTARY_FINDER_REPORT",
      capturedAtIso: new Date().toISOString(),
    }),
    "UNVERIFIED"
  );

  const now = 1_700_000_000_000;
  const cache = new AccountScopedLocationCache();
  cache.set(
    "user_a",
    "acc_1",
    {
      observationId: "obs_1",
      accessoryId: "acc_1",
      source: "VOLUNTARY_FINDER_REPORT",
      capturedAtIso: new Date(now).toISOString(),
      accuracyMeters: 25,
      authorizationContext: "VOLUNTARY_FINDER",
    },
    10,
    now
  );
  // Strict account isolation
  assert.equal(cache.get("user_b", "acc_1", now + 1000), null);
  assert.ok(cache.get("user_a", "acc_1", now + 1000));
  // Expiry check
  assert.equal(cache.get("user_a", "acc_1", now + 11 * 60 * 1000), null);

  // Automatic purge on logout
  cache.set(
    "user_a",
    "acc_2",
    {
      observationId: "obs_2",
      accessoryId: "acc_2",
      source: "OWNER_REPORTED",
      capturedAtIso: new Date(now).toISOString(),
      accuracyMeters: 15,
      authorizationContext: "OWNER",
    },
    10,
    now
  );
  cache.purgeAccount("user_a");
  assert.equal(cache.get("user_a", "acc_2", now + 1000), null);
});

test("Private media validates magic bytes, blocks spoofed MIME & quarantined files, and enforces signed tokens", () => {
  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  assert.equal(detectFileSignature(pngBytes), "image/png");
  const validPng = validatePrivateMediaUpload({
    declaredMime: "image/png",
    bytes: pngBytes,
  });
  assert.equal(validPng.ok, true);

  // Spoofed executable disguised as image/png MUST fail
  const fakePng = Buffer.from("#!/bin/sh\nrm -rf /\n", "utf8");
  const spoofCheck = validatePrivateMediaUpload({
    declaredMime: "image/png",
    bytes: fakePng,
  });
  assert.equal(spoofCheck.ok, false);

  // Malware quarantine gating
  assert.equal(isMediaScanDeliverable("PENDING_SCAN"), false);
  assert.equal(isMediaScanDeliverable("QUARANTINED"), false);
  assert.equal(isMediaScanDeliverable("BLOCKED"), false);
  assert.equal(isMediaScanDeliverable("CLEAN"), true);

  // Short-lived signed media token
  const now = 1_700_000_000_000;
  const token = mintPrivateMediaToken(
    { assetId: "att_123", userId: "user_a", ttlSeconds: 60 },
    now
  );
  const verified = verifyPrivateMediaToken(token, { assetId: "att_123", userId: "user_a" }, now + 10_000);
  assert.equal(verified.valid, true);
  // Wrong user rejected
  assert.equal(
    verifyPrivateMediaToken(token, { assetId: "att_123", userId: "user_b" }, now + 10_000).valid,
    false
  );
  // Expired rejected
  assert.equal(
    verifyPrivateMediaToken(token, { assetId: "att_123", userId: "user_a" }, now + 70_000).valid,
    false
  );
  // Tampered rejected
  assert.equal(
    verifyPrivateMediaToken(token + "z", { assetId: "att_123", userId: "user_a" }, now + 10_000).valid,
    false
  );
});

test("Phase 1 performance micro-benchmarks stay well within ADR-010 budgets", () => {
  const iterations = 200;

  const t0 = performance.now();
  for (let i = 0; i < iterations; i++) {
    const enc = encryptForDomain("messaging", `benchmark-message-${i}`);
    decryptForDomain("messaging", enc);
  }
  const encAvgMs = (performance.now() - t0) / iterations;
  assert.ok(encAvgMs < 2.0, `HKDF AES-256-GCM avg ${encAvgMs.toFixed(4)}ms exceeded budget`);

  const t1 = performance.now();
  for (let i = 0; i < iterations; i++) {
    const cur = encodeCursor({ kind: "ts_id", ts: "2026-12-04T12:00:00Z", id: `id_${i}` });
    decodeCursor(cur);
  }
  const curAvgMs = (performance.now() - t1) / iterations;
  assert.ok(curAvgMs < 0.5, `Cursor encode+decode avg ${curAvgMs.toFixed(4)}ms exceeded budget`);

  const t2 = performance.now();
  for (let i = 0; i < iterations; i++) {
    parseEcosystemQrPayload(`cele://v1/pay-vendor/tok_${i}`);
  }
  const qrAvgMs = (performance.now() - t2) / iterations;
  assert.ok(qrAvgMs < 0.2, `QR parse avg ${qrAvgMs.toFixed(4)}ms exceeded budget`);

  console.log(
    `[BENCHMARK] HKDF AES-256-GCM RT: ${encAvgMs.toFixed(4)}ms | Cursor RT: ${curAvgMs.toFixed(4)}ms | QR Parse: ${qrAvgMs.toFixed(4)}ms`
  );
});
