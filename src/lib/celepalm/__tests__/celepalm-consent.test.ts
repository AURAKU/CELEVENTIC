import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { CELEPALM_CONSENT_POLICY_VERSION, CELEPALM_STORED_CONSENT_FIELDS } from "@/lib/celepalm/consent-policy";
import { handleConsentAccept, handleConsentWithdraw } from "@/lib/celepalm/consent-handlers";
import {
  acceptCelePalmConsent,
  createFileConsentStore,
  createMemoryConsentStore,
  defaultCelePalmConsentFile,
  findActiveConsent,
  type CelePalmStoredConsent,
} from "@/lib/celepalm/consent-store";

const userA = { user: { id: "user-a" } };
const userB = { user: { id: "user-b" } };

describe("CelePalm signed-in consent", () => {
  it("does not grant consent until the signed-in user accepts", () => {
    const store = createMemoryConsentStore();
    assert.equal(findActiveConsent(store, "user-a"), null);
    const missing = handleConsentAccept(null, { userId: "user-a" }, store);
    assert.equal(missing.status, 401);
    assert.equal(store.read().length, 0);

    const otherUser = handleConsentAccept(userA, { userId: "user-b" }, store);
    assert.equal(otherUser.status, 403);
    assert.equal(findActiveConsent(store, "user-a"), null);
    assert.equal(findActiveConsent(store, "user-b"), null);
  });

  it("searches for an active row before adding one and stays idempotent", () => {
    const inner = createMemoryConsentStore();
    const calls: string[] = [];
    const store = {
      read() {
        calls.push("read");
        return inner.read();
      },
      write(records: readonly CelePalmStoredConsent[]) {
        calls.push("write");
        inner.write(records);
      },
    };

    const first = handleConsentAccept(userA, {}, store, new Date("2026-12-10T00:00:00.000Z"));
    assert.equal(first.status, 200);
    if (first.status !== 200) return;
    assert.equal(first.body.created, true);
    assert.ok(calls.indexOf("read") < calls.indexOf("write"));
    const writesAfterFirst = calls.filter((call) => call === "write").length;

    const second = handleConsentAccept(userA, {}, store, new Date("2026-12-11T00:00:00.000Z"));
    assert.equal(second.status, 200);
    if (second.status !== 200) return;
    assert.equal(second.body.created, false);
    assert.equal(second.body.record.id, first.body.record.id);
    assert.equal(second.body.record.acceptedAt, "2026-12-10T00:00:00.000Z");
    assert.equal(calls.filter((call) => call === "write").length, writesAfterFirst);
    assert.equal(store.read().length, 1);
  });

  it("stores only the user, policy version, and acceptance timestamps", () => {
    const store = createMemoryConsentStore();
    const accepted = handleConsentAccept(
      userA,
      { policyVersion: CELEPALM_CONSENT_POLICY_VERSION },
      store,
      new Date("2026-12-10T01:02:03.000Z")
    );
    assert.equal(accepted.status, 200);
    if (accepted.status !== 200) return;
    const record = accepted.body.record;
    assert.deepEqual(Object.keys(record).sort(), [...CELEPALM_STORED_CONSENT_FIELDS].sort());
    assert.equal(record.userId, "user-a");
    assert.equal(record.policyVersion, CELEPALM_CONSENT_POLICY_VERSION);
    assert.equal(record.acceptedAt, "2026-12-10T01:02:03.000Z");
    assert.equal(record.withdrawnAt, null);
    for (const forbidden of ["palmImage", "image", "template", "embedding", "cameraFrame", "verified"]) {
      assert.equal(Object.hasOwn(record, forbidden), false);
    }

    const blocked = handleConsentAccept(userA, { template: "tpl", palmImage: "raw" }, store);
    assert.equal(blocked.status, 400);
    assert.equal(store.read().length, 1);
  });

  it("clears active consent on withdraw and records a new acceptance afterward", () => {
    const store = createMemoryConsentStore();
    const accepted = acceptCelePalmConsent(store, "user-a", new Date("2026-12-10T00:00:00.000Z"));
    const withdrawn = handleConsentWithdraw(
      userA,
      {},
      store,
      new Date("2026-12-10T02:00:00.000Z")
    );
    assert.equal(withdrawn.status, 200);
    if (withdrawn.status !== 200) return;
    assert.equal(withdrawn.body.active, false);
    assert.equal(withdrawn.body.changed, true);
    assert.equal(withdrawn.body.record?.withdrawnAt, "2026-12-10T02:00:00.000Z");
    assert.equal(findActiveConsent(store, "user-a"), null);

    const repeat = handleConsentWithdraw(userA, {}, store, new Date("2026-12-10T03:00:00.000Z"));
    assert.equal(repeat.status, 200);
    if (repeat.status !== 200) return;
    assert.equal(repeat.body.changed, false);
    assert.equal(store.read()[0]?.withdrawnAt, "2026-12-10T02:00:00.000Z");

    const again = handleConsentAccept(userA, {}, store, new Date("2026-12-10T04:00:00.000Z"));
    assert.equal(again.status, 200);
    if (again.status !== 200) return;
    assert.equal(again.body.created, true);
    assert.notEqual(again.body.record.id, accepted.record.id);
    assert.equal(again.body.record.withdrawnAt, null);
    assert.equal(store.read().length, 2);
    assert.equal(findActiveConsent(store, "user-a")?.id, again.body.record.id);
  });

  it("keeps consent isolated to the signed-in user", () => {
    const store = createMemoryConsentStore();
    handleConsentAccept(userA, {}, store, new Date("2026-12-10T00:00:00.000Z"));
    handleConsentAccept(userB, {}, store, new Date("2026-12-10T00:00:00.000Z"));
    handleConsentWithdraw(userA, {}, store, new Date("2026-12-10T05:00:00.000Z"));
    assert.equal(findActiveConsent(store, "user-a"), null);
    assert.equal(findActiveConsent(store, "user-b")?.userId, "user-b");
    assert.equal(findActiveConsent(store, "user-b")?.withdrawnAt, null);
  });

  it("persists the consent row across store instances and drops biometric fields", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "celepalm-consent-"));
    try {
      const file = path.join(dir, "consent.json");
      const first = createFileConsentStore(file);
      const accepted = acceptCelePalmConsent(first, "user-a", new Date("2026-12-10T00:00:00.000Z"));
      const second = createFileConsentStore(file);
      const active = findActiveConsent(second, "user-a");
      assert.equal(active?.id, accepted.record.id);
      assert.equal(active?.withdrawnAt, null);

      const poisoned = {
        ...accepted.record,
        palmImage: "raw-image",
        template: "template-bytes",
        embedding: [0.1, 0.2],
        cameraFrame: "frame-bytes",
        verified: true,
      };
      second.write([poisoned]);
      const raw = readFileSync(file, "utf8");
      const parsed = JSON.parse(raw) as unknown[];
      assert.equal(parsed.length, 1);
      assert.deepEqual(
        Object.keys(parsed[0] as object).sort(),
        [...CELEPALM_STORED_CONSENT_FIELDS].sort()
      );
      assert.equal(raw.includes("raw-image"), false);
      assert.equal(raw.includes("template-bytes"), false);
      assert.equal(raw.includes("frame-bytes"), false);
      assert.equal(raw.includes("\"verified\""), false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("keeps the ledger path out of git and the routes bound to the session", () => {
    assert.match(defaultCelePalmConsentFile(), /\.data\/celepalm-consent\.json$/);
    const gitignore = readFileSync(new URL("../../../../.gitignore", import.meta.url), "utf8");
    assert.match(gitignore, /^\/\.data\/$/m);

    const acceptRoute = readFileSync(
      new URL("../../../app/api/v2/celepalm/consent/accept/route.ts", import.meta.url),
      "utf8"
    );
    const withdrawRoute = readFileSync(
      new URL("../../../app/api/v2/celepalm/consent/withdraw/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(acceptRoute, /const session = await getSession\(\)/);
    assert.match(acceptRoute, /handleConsentAccept\(session,/);
    assert.match(withdrawRoute, /const session = await getSession\(\)/);
    assert.match(withdrawRoute, /handleConsentWithdraw\(session,/);
    assert.equal(/getUserMedia|mediaDevices/.test(acceptRoute + withdrawRoute), false);

    const client = readFileSync(
      new URL("../../../app/dashboard/celeid/celepalm/celepalm-enrollment-client.tsx", import.meta.url),
      "utf8"
    );
    assert.match(client, /\/api\/v2\/celepalm\/consent\/accept/);
    assert.match(client, /\/api\/v2\/celepalm\/consent\/withdraw/);
    assert.match(client, /\/api\/v2\/celepalm\/capture/);
    assert.match(client, /\/api\/v2\/celepalm\/activate/);
    assert.match(client, /\/api\/v2\/celepalm\/bind/);
    assert.match(client, /honestEnrollmentStatus\(side, reason/);
    assert.equal(/enrollment succeeded|palm enrolled|setVerified\(true\)|Palm stored successfully/i.test(client), false);
  });
});
