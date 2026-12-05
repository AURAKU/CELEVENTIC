import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { createIsolatedTestDatabase } from "./test-db-helper";

const { tmpDir, databaseUrl } = createIsolatedTestDatabase("celeyou-phase91-pairing-");
process.env.DATABASE_URL = databaseUrl;

/**
 * Phase 9.1 — pairing code outcomes at the real service (isolated DB).
 * Single-use and expiry enforcement must be unchanged; only the REPORTED reason is now distinct, and only where that
 * cannot act as an oracle for code values.
 */
describe("Phase 9.1 — workstation pairing code outcomes (isolated DB)", () => {
  let adminId: string;
  const db = async () => (await import("@/lib/prisma")).prisma;
  const svc = () => import("../workstation.service");

  async function expectCode(run: () => Promise<unknown>, code: string) {
    await assert.rejects(run(), (e: { code?: string; httpStatus?: number; message?: string }) => {
      assert.equal(e.code, code);
      assert.equal(e.httpStatus, 401);
      return true;
    });
  }
  async function newStation(code: string) {
    const { createWorkstationAndMintPairingCode } = await svc();
    const r = await createWorkstationAndMintPairingCode({ code, name: `Station ${code}`, actorUserId: adminId });
    return { code: r.workstation.code, workstationId: r.workstation.id, pairingCode: r.pairingCode };
  }

  before(async () => {
    const prisma = await db();
    const admin = await prisma.user.create({
      data: { email: `p91pair-${randomUUID().slice(0, 6)}@celeventic.test`, name: "P91 Pair", role: "SUPER_ADMIN", status: "ACTIVE" },
    });
    adminId = admin.id;
  });
  after(async () => {
    await (await db()).$disconnect();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("a fresh code pairs once; reusing the consumed code reports NOT_ACTIVE and cannot pair again", async () => {
    const { pairWorkstationWithCode } = await svc();
    const ws = await newStation("WS-P91-A");
    const first = await pairWorkstationWithCode({ workstationCode: ws.code, pairingCode: ws.pairingCode });
    assert.equal(first.workstationCode, "WS-P91-A");
    assert.match(first.workstationSecret, /^cyws_/);
    await expectCode(() => pairWorkstationWithCode({ workstationCode: ws.code, pairingCode: ws.pairingCode }), "PAIRING_CODE_NOT_ACTIVE");
    // a second, different guess against a paired workstation reveals nothing about code values
    await expectCode(() => pairWorkstationWithCode({ workstationCode: ws.code, pairingCode: "AAAAAAAAAAAA" }), "PAIRING_CODE_NOT_ACTIVE");
    const row = await (await db()).productionWorkstation.findUniqueOrThrow({ where: { id: ws.workstationId } });
    assert.equal(row.pairingCodeHash, null, "single-use: the hash is gone after pairing");
  });

  it("a wrong code against an ACTIVE code is INVALID and does not consume or weaken the real code", async () => {
    const { pairWorkstationWithCode } = await svc();
    const ws = await newStation("WS-P91-B");
    await expectCode(() => pairWorkstationWithCode({ workstationCode: ws.code, pairingCode: "WRONGWRONG12" }), "PAIRING_CODE_INVALID");
    const ok = await pairWorkstationWithCode({ workstationCode: ws.code, pairingCode: ws.pairingCode });
    assert.equal(ok.workstationCode, "WS-P91-B");
  });

  it("the code is accepted case-insensitively and with surrounding whitespace (typing tolerance), still single-use", async () => {
    const { pairWorkstationWithCode } = await svc();
    const ws = await newStation("WS-P91-C");
    const ok = await pairWorkstationWithCode({ workstationCode: ws.code.toLowerCase(), pairingCode: `  ${ws.pairingCode.toLowerCase()} ` });
    assert.equal(ok.workstationCode, "WS-P91-C");
    await expectCode(() => pairWorkstationWithCode({ workstationCode: ws.code, pairingCode: ws.pairingCode }), "PAIRING_CODE_NOT_ACTIVE");
  });

  it("an expired code is reported EXPIRED only to a caller who presented the correct code; a wrong code stays INVALID", async () => {
    const { pairWorkstationWithCode } = await svc();
    const ws = await newStation("WS-P91-D");
    await (await db()).productionWorkstation.update({ where: { id: ws.workstationId }, data: { pairingCodeExpiresAt: new Date(Date.now() - 1000) } });
    await expectCode(() => pairWorkstationWithCode({ workstationCode: ws.code, pairingCode: ws.pairingCode }), "PAIRING_CODE_EXPIRED");
    await expectCode(() => pairWorkstationWithCode({ workstationCode: ws.code, pairingCode: "WRONGWRONG12" }), "PAIRING_CODE_INVALID");
    // expiry is still enforced: it never paired
    const row = await (await db()).productionWorkstation.findUniqueOrThrow({ where: { id: ws.workstationId } });
    assert.equal(row.credentialHash, null);
  });

  it("rotating the code invalidates the previous one; the new one works once", async () => {
    const { pairWorkstationWithCode, rotateWorkstationPairingCode } = await svc();
    const ws = await newStation("WS-P91-E");
    const rotated = await rotateWorkstationPairingCode({ workstationId: ws.workstationId, actorUserId: adminId });
    await expectCode(() => pairWorkstationWithCode({ workstationCode: ws.code, pairingCode: ws.pairingCode }), "PAIRING_CODE_INVALID");
    const ok = await pairWorkstationWithCode({ workstationCode: ws.code, pairingCode: rotated.pairingCode });
    assert.equal(ok.workstationCode, "WS-P91-E");
  });

  it("revoked and unknown workstations stay indistinguishable (no existence/revocation oracle)", async () => {
    const { pairWorkstationWithCode, revokeWorkstation } = await svc();
    const ws = await newStation("WS-P91-F");
    await revokeWorkstation({ workstationId: ws.workstationId, actorUserId: adminId, reason: "Phase 9.1 pairing test" });
    const outcomes: Array<{ code?: string; message?: string; httpStatus?: number }> = [];
    for (const args of [
      { workstationCode: ws.code, pairingCode: ws.pairingCode },
      { workstationCode: "WS-DOES-NOT-EXIST", pairingCode: ws.pairingCode },
    ]) {
      await assert.rejects(pairWorkstationWithCode(args), (e: { code?: string; message?: string; httpStatus?: number }) => { outcomes.push({ code: e.code, message: e.message, httpStatus: e.httpStatus }); return true; });
    }
    assert.equal(outcomes[0].code, "WORKSTATION_UNAUTHORIZED");
    assert.deepEqual(outcomes[0], outcomes[1], "same code, status and message for revoked vs unknown");
  });

  it("the production error payload carries the machine code the desktop app maps from", async () => {
    const { toProductionErrorPayload } = await import("@/lib/celeyou-production/errors");
    const { pairWorkstationWithCode } = await svc();
    const ws = await newStation("WS-P91-G");
    await pairWorkstationWithCode({ workstationCode: ws.code, pairingCode: ws.pairingCode });
    try {
      await pairWorkstationWithCode({ workstationCode: ws.code, pairingCode: ws.pairingCode });
      assert.fail("must reject");
    } catch (e) {
      const p = toProductionErrorPayload(e);
      assert.equal(p.status, 401);
      assert.equal(p.body.code, "PAIRING_CODE_NOT_ACTIVE");
      assert.ok(!JSON.stringify(p.body).includes(ws.pairingCode), "the code is never echoed back");
    }
  });
});
