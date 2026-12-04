const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const VM = require("../renderer/view-model.js");

const NOW = Date.parse("2026-12-04T12:00:10Z");
const base = { serverBaseUrl: "http://localhost:3000", workstationCode: "WS-MAC-01", workstationName: "MacBook Station", lastHeartbeatAtIso: "2026-12-04T12:00:05Z", lastError: null, devices: [] };

describe("connection mode", () => {
  it("unpaired: pairing form visible, connected panel hidden", () => {
    const v = VM.deriveView({ connectionState: "UNPAIRED", workstationCode: null, devices: [] }, NOW);
    assert.equal(v.mode, "UNPAIRED");
    assert.equal(v.showPairForm, true);
    assert.equal(v.showConnectedPanel, false);
  });
  for (const state of ["ONLINE", "CONNECTING", "RECONNECTING"]) {
    it(`paired (${state}): pairing form HIDDEN, connected panel shown`, () => {
      const v = VM.deriveView({ ...base, connectionState: state }, NOW);
      assert.equal(v.mode, "CONNECTED");
      assert.equal(v.showPairForm, false);
      assert.equal(v.showConnectedPanel, true);
      assert.equal(v.canReconnect, true);
    });
  }
  it("rejected credentials: form shown again with an explanation and the (non-secret) workstation code prefilled", () => {
    const v = VM.deriveView({ ...base, connectionState: "UNAUTHORIZED", lastError: "Workstation credentials rejected or revoked." }, NOW);
    assert.equal(v.mode, "REAUTH_REQUIRED");
    assert.equal(v.showPairForm, true);
    assert.equal(v.showReauthBanner, true);
    assert.equal(v.prefillWorkstationCode, "WS-MAC-01");
    assert.match(v.connectionProblem, /fresh pairing code/i);
  });
});

describe("connected panel facts", () => {
  const v = VM.deriveView({ ...base, connectionState: "ONLINE", devices: [{}, {}] }, NOW);
  it("shows workstation name, status, server, heartbeat and hardware count", () => {
    assert.equal(v.workstationName, "MacBook Station");
    assert.equal(v.statusLabel, "Online");
    assert.equal(v.server, "http://localhost:3000");
    assert.equal(v.lastHeartbeat, "5 s ago");
    assert.equal(v.hardwareCount, 2);
  });
  it("relative time and missing heartbeat", () => {
    assert.equal(VM.relativeTime(null, NOW), "pending");
    assert.equal(VM.relativeTime("2026-12-04T11:55:00Z", NOW), "5 min ago");
    assert.equal(VM.relativeTime("garbage", NOW), "pending");
  });
  it("connection problems are worded for operators, never raw errors", () => {
    const v2 = VM.deriveView({ ...base, connectionState: "RECONNECTING", lastError: "TypeError: fetch failed ECONNREFUSED 127.0.0.1:3000 at node:internal" }, NOW);
    assert.ok(!/fetch failed|ECONNREFUSED|node:internal/.test(v2.connectionProblem));
    assert.match(v2.connectionProblem, /saved credentials are kept/i);
  });
  it("hardware count/state never changes the connection mode", () => {
    const noDev = VM.deriveView({ ...base, connectionState: "ONLINE", devices: [] }, NOW);
    const dev = VM.deriveView({ ...base, connectionState: "ONLINE", devices: [{ compatibilityStatus: "SDK_REQUIRED" }] }, NOW);
    assert.equal(noDev.mode, dev.mode);
    assert.equal(noDev.statusLabel, dev.statusLabel);
    assert.equal(noDev.connectionProblem, dev.connectionProblem);
  });
});

describe("pair failure presentation", () => {
  it("adds fresh-code instructions when a new code is needed and requests clearing the field", () => {
    const f = VM.describePairFailure({ ok: false, code: "PAIRING_CODE_EXPIRED", message: "That pairing code has expired.", clearCode: true, needsFreshCode: true, freshCodeSteps: null });
    assert.equal(f.clearCode, true);
    assert.match(f.text, /Rotate pairing code/);
    assert.match(f.text, /single-use/);
  });
  it("keeps the code for retryable problems and gives no instructions", () => {
    const f = VM.describePairFailure({ ok: false, code: "SERVER_UNREACHABLE", message: "Could not reach the server.", clearCode: false, needsFreshCode: false });
    assert.equal(f.clearCode, false);
    assert.ok(!/Rotate pairing code/.test(f.text));
  });
  it("tolerates a malformed result", () => {
    assert.match(VM.describePairFailure(undefined).text, /could not be completed/i);
  });
});

describe("single-flight guard (duplicate clicks)", () => {
  it("runs once while in flight and ignores the repeats, then allows the next run", async () => {
    let calls = 0;
    const run = VM.singleFlight(async () => { calls += 1; await new Promise((r) => setTimeout(r, 30)); return "done"; });
    const [a, b, c] = await Promise.all([run(), run(), run()]);
    assert.equal(calls, 1);
    assert.equal(a, "done");
    assert.deepEqual([b, c], [{ ignored: true }, { ignored: true }]);
    assert.equal(await run(), "done");
    assert.equal(calls, 2);
  });
  it("releases the guard after a failure", async () => {
    let n = 0;
    const run = VM.singleFlight(async () => { n += 1; if (n === 1) throw new Error("x"); return "ok"; });
    await assert.rejects(run());
    assert.equal(await run(), "ok");
  });
});
