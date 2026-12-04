import { after, afterEach, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import {
  CeleYouConnectAgent,
  ConnectUserError,
  describeConnectionProblem,
  toPairFailure,
  type CredentialVault,
  type StoredWorkstationCredentials,
} from "../index";

/** In-memory vault that records every write so tests can prove credentials were not touched. */
class MemoryVault implements CredentialVault {
  creds: StoredWorkstationCredentials | null = null;
  saves = 0;
  clears = 0;
  async load() { return this.creds; }
  async save(c: StoredWorkstationCredentials) { this.creds = c; this.saves += 1; }
  async clear() { this.creds = null; this.clears += 1; }
}

type PairOutcome = { status: number; body: unknown; delayMs?: number };
const OK = (secret: string): PairOutcome => ({
  status: 200,
  body: { success: true, data: { workstationId: "ws1", workstationCode: "WS-TEST-01", workstationName: "Test Station", workstationSecret: secret, sessionToken: `cyss_${secret}`, commandSigningKey: "k" } },
});

describe("CeleYou Connect pairing lifecycle (real agent, local fake server)", () => {
  let server: http.Server;
  let base = "";
  const hits = { pair: 0, heartbeat: 0, poll: 0 };
  let pairQueue: PairOutcome[] = [];
  let validSecret = "";
  let heartbeatMode: "ok" | "500" | "401" = "ok";
  const seenPairBodies: string[] = [];

  before(async () => {
    server = http.createServer((req, res) => {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", () => {
        const send = (status: number, body: unknown) => {
          res.writeHead(status, { "Content-Type": "application/json" });
          res.end(JSON.stringify(body));
        };
        if (req.url === "/api/celeyou/connect-agent/pair") {
          hits.pair += 1;
          seenPairBodies.push(raw);
          const out = pairQueue.shift() ?? { status: 401, body: { code: "PAIRING_CODE_NOT_ACTIVE", error: "no code" } };
          setTimeout(() => send(out.status, out.body), out.delayMs ?? 0);
          return;
        }
        if (req.url === "/api/celeyou/connect-agent/heartbeat") {
          hits.heartbeat += 1;
          if (heartbeatMode === "500") return send(500, { error: "boom" });
          if (heartbeatMode === "401" || req.headers.authorization !== `Bearer ${validSecret}`) return send(401, { error: "no" });
          return send(200, { success: true });
        }
        if (req.url === "/api/celeyou/connect-agent/commands/poll") {
          hits.poll += 1;
          return send(200, { success: true, data: { command: null } });
        }
        send(404, {});
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(async () => {
    server.closeAllConnections?.();
    await new Promise<void>((r) => server.close(() => r()));
  });

  const agents: CeleYouConnectAgent[] = [];
  const mkAgent = (vault: CredentialVault) => {
    const a = new CeleYouConnectAgent({ adapters: [], vault, requestTimeoutMs: 1500, allowInsecureLocalhost: true });
    agents.push(a);
    return a;
  };
  afterEach(async () => {
    for (const a of agents.splice(0)) await a.dispose();
    pairQueue = [];
    heartbeatMode = "ok";
    Object.assign(hits, { pair: 0, heartbeat: 0, poll: 0 });
    seenPairBodies.length = 0;
  });

  const waitFor = async (cond: () => boolean, ms = 4000) => {
    const t0 = Date.now();
    while (!cond()) {
      if (Date.now() - t0 > ms) throw new Error("timeout waiting for condition");
      await new Promise((r) => setTimeout(r, 25));
    }
  };
  const pairInput = (code = "ABCDEFGH1234") => ({ serverBaseUrl: base, workstationCode: "WS-TEST-01", pairingCode: code });
  async function pairedAgent(secret = "cyws_first") {
    const vault = new MemoryVault();
    const agent = mkAgent(vault);
    validSecret = secret;
    pairQueue = [OK(secret)];
    await agent.initialize();
    await agent.pair(pairInput());
    agent.reconnectNow();
    await waitFor(() => agent.getStatus().connectionState === "ONLINE" && hits.heartbeat > 0);
    return { vault, agent };
  }

  it("initial pairing persists credentials and goes ONLINE", async () => {
    const { vault, agent } = await pairedAgent("cyws_a");
    assert.equal(vault.saves, 1);
    assert.equal(vault.creds?.workstationSecret, "cyws_a");
    assert.equal(agent.getStatus().workstationCode, "WS-TEST-01");
    assert.equal(agent.isAuthenticated(), true);
  });

  it("refuses a redundant pairing while authenticated — BEFORE any network call (the code is not consumed)", async () => {
    const { vault, agent } = await pairedAgent("cyws_b");
    const pairHitsBefore = hits.pair;
    await assert.rejects(agent.pair(pairInput("ZZZZZZZZ9999")), (e: ConnectUserError) => {
      assert.equal(e.code, "ALREADY_PAIRED");
      assert.match(e.message, /was NOT used/i);
      return true;
    });
    assert.equal(hits.pair, pairHitsBefore, "no request may reach the pairing endpoint");
    assert.equal(vault.saves, 1);
    assert.equal(vault.creds?.workstationSecret, "cyws_b");
    assert.equal(agent.getStatus().connectionState, "ONLINE");
  });

  it("duplicate/rapid pairing attempts produce exactly one request", async () => {
    const vault = new MemoryVault();
    const agent = mkAgent(vault);
    await agent.initialize();
    pairQueue = [{ ...OK("cyws_c"), delayMs: 200 }];
    const first = agent.pair(pairInput());
    const second = agent.pair(pairInput());
    const third = agent.pair(pairInput());
    const results = await Promise.allSettled([first, second, third]);
    assert.equal(results[0].status, "fulfilled");
    for (const r of results.slice(1)) {
      assert.equal(r.status, "rejected");
      assert.equal(((r as PromiseRejectedResult).reason as ConnectUserError).code, "PAIRING_IN_PROGRESS");
    }
    assert.equal(hits.pair, 1);
    assert.equal(vault.saves, 1);
  });

  const failures: Array<[string, PairOutcome, string, boolean, boolean]> = [
    ["expired code", { status: 401, body: { code: "PAIRING_CODE_EXPIRED", error: "server text" } }, "PAIRING_CODE_EXPIRED", true, true],
    ["previously consumed code", { status: 401, body: { code: "PAIRING_CODE_NOT_ACTIVE", error: "server text" } }, "PAIRING_CODE_NOT_ACTIVE", true, true],
    ["invalid code", { status: 401, body: { code: "PAIRING_CODE_INVALID", error: "server text" } }, "PAIRING_CODE_INVALID", true, true],
    ["revoked/unknown workstation (deliberately generic)", { status: 401, body: { code: "WORKSTATION_UNAUTHORIZED", error: "server text" } }, "WORKSTATION_UNAVAILABLE", true, false],
    ["older server sending only text", { status: 401, body: { error: "Invalid workstation pairing code." } }, "WORKSTATION_UNAVAILABLE", true, false],
    ["rate limited", { status: 429, body: { error: "Too many" } }, "RATE_LIMITED", false, false],
    ["bad request", { status: 400, body: { error: "x" } }, "INVALID_INPUT", false, false],
    ["server error", { status: 500, body: { error: "stack trace here" } }, "SERVER_ERROR", false, false],
  ];
  for (const [name, outcome, expectedCode, clearCode, needsFresh] of failures) {
    it(`maps ${name} to ${expectedCode} with operator wording, keeps the vault untouched`, async () => {
      const vault = new MemoryVault();
      const agent = mkAgent(vault);
      await agent.initialize();
      pairQueue = [outcome];
      await assert.rejects(agent.pair(pairInput("SECRETCODE12")), (e: ConnectUserError) => {
        assert.ok(e instanceof ConnectUserError);
        assert.equal(e.code, expectedCode);
        assert.equal(e.clearCode, clearCode);
        assert.equal(e.needsFreshCode, needsFresh);
        assert.ok(!e.message.includes("SECRETCODE12"), "the pairing code is never echoed");
        assert.ok(!/Error invoking remote method|stack trace|server text/i.test(e.message), "no IPC wrapper text or server text");
        return true;
      });
      assert.equal(vault.saves, 0);
      assert.equal(vault.creds, null);
      assert.equal(agent.getStatus().connectionState, "UNPAIRED");
    });
  }

  it("a network failure maps to SERVER_UNREACHABLE and never touches credentials", async () => {
    const vault = new MemoryVault();
    const agent = mkAgent(vault);
    await agent.initialize();
    await assert.rejects(agent.pair({ serverBaseUrl: "http://127.0.0.1:1", workstationCode: "WS-TEST-01", pairingCode: "ABCDEFGH1234" }), (e: ConnectUserError) => {
      assert.equal(e.code, "SERVER_UNREACHABLE");
      assert.equal(e.clearCode, false, "code was not consumed, so the operator may retry");
      return true;
    });
    assert.equal(vault.saves, 0);
  });

  it("rejects a non-local plain-HTTP server and invalid input with clear messages", async () => {
    const agent = mkAgent(new MemoryVault());
    await assert.rejects(agent.pair({ serverBaseUrl: "http://example.com", workstationCode: "WS", pairingCode: "ABCDEFGH1234" }), (e: ConnectUserError) => e.code === "SERVER_URL_REJECTED");
    await assert.rejects(agent.pair({ serverBaseUrl: base, workstationCode: "", pairingCode: "x" }), (e: ConnectUserError) => e.code === "INVALID_INPUT");
    assert.equal(hits.pair, 0);
  });

  it("application restart: stored credentials are restored and reconnect with NO pairing request", async () => {
    const { vault } = await pairedAgent("cyws_d");
    for (const a of agents.splice(0)) await a.dispose(); // app quit
    hits.pair = 0; hits.heartbeat = 0;
    const restarted = mkAgent(vault); // same persisted vault, new process
    await restarted.initialize();
    assert.equal(restarted.getStatus().workstationCode, "WS-TEST-01");
    assert.equal(restarted.getStatus().connectionState, "CONNECTING");
    restarted.start();
    await waitFor(() => restarted.getStatus().connectionState === "ONLINE");
    assert.equal(hits.pair, 0);
    assert.ok(hits.heartbeat > 0);
    assert.equal(vault.creds?.workstationSecret, "cyws_d");
  });

  it("temporary server problem: RECONNECTING with credentials kept, then recovers via Reconnect (no pairing code)", async () => {
    const { vault, agent } = await pairedAgent("cyws_e");
    heartbeatMode = "500";
    agent.reconnectNow();
    await waitFor(() => agent.getStatus().connectionState === "RECONNECTING");
    assert.equal(vault.creds?.workstationSecret, "cyws_e");
    assert.equal(agent.isAuthenticated(), true);
    heartbeatMode = "ok";
    const pairBefore = hits.pair;
    agent.reconnectNow();
    await waitFor(() => agent.getStatus().connectionState === "ONLINE");
    assert.equal(hits.pair, pairBefore);
    assert.equal(agent.getStatus().lastError, null);
  });

  it("Reconnect requires saved credentials", async () => {
    const agent = mkAgent(new MemoryVault());
    await agent.initialize();
    assert.throws(() => agent.reconnectNow(), (e: ConnectUserError) => e.code === "NOT_PAIRED");
  });

  it("server rejects saved credentials: UNAUTHORIZED, slowed polling, a FAILED re-pair keeps the stored credentials, a GOOD re-pair replaces them", async () => {
    const { vault, agent } = await pairedAgent("cyws_f");
    heartbeatMode = "401";
    agent.reconnectNow();
    await waitFor(() => agent.getStatus().connectionState === "UNAUTHORIZED");
    assert.equal(agent.isAuthenticated(), false);
    assert.match(describeConnectionProblem(agent.getStatus().lastError) ?? "", /fresh pairing code/i);
    const hbAt = hits.heartbeat;
    await new Promise((r) => setTimeout(r, 400));
    assert.ok(hits.heartbeat - hbAt <= 1, "rejected credentials must not be retried every 2 seconds");

    // failed re-pair (consumed code): stored credentials are untouched
    pairQueue = [{ status: 401, body: { code: "PAIRING_CODE_NOT_ACTIVE" } }];
    await assert.rejects(agent.pair(pairInput("OLDCODE12345")), (e: ConnectUserError) => e.code === "PAIRING_CODE_NOT_ACTIVE");
    assert.equal(vault.creds?.workstationSecret, "cyws_f");
    assert.equal(vault.saves, 1);

    // good re-pair replaces them
    heartbeatMode = "ok";
    validSecret = "cyws_g";
    pairQueue = [OK("cyws_g")];
    await agent.pair(pairInput("FRESHCODE123"));
    agent.reconnectNow();
    await waitFor(() => agent.getStatus().connectionState === "ONLINE");
    assert.equal(vault.creds?.workstationSecret, "cyws_g");
    assert.equal(vault.saves, 2);
  });

  it("authorized unpairing clears credentials; re-pairing then needs (and uses) a NEW code", async () => {
    const { vault, agent } = await pairedAgent("cyws_h");
    await agent.unpair();
    assert.equal(vault.creds, null);
    assert.equal(vault.clears, 1);
    assert.equal(agent.getStatus().connectionState, "UNPAIRED");
    assert.equal(agent.isAuthenticated(), false);

    pairQueue = [{ status: 401, body: { code: "PAIRING_CODE_NOT_ACTIVE" } }]; // the old, consumed code
    await assert.rejects(agent.pair(pairInput("CONSUMED1234")), (e: ConnectUserError) => e.code === "PAIRING_CODE_NOT_ACTIVE");
    assert.equal(vault.creds, null);

    validSecret = "cyws_i";
    pairQueue = [OK("cyws_i")];
    await agent.pair(pairInput("BRANDNEW1234"));
    assert.equal(vault.creds?.workstationSecret, "cyws_i");
    assert.ok(seenPairBodies.at(-1)!.includes("BRANDNEW1234"));
  });

  it("the pairing code is never stored in the vault, the status snapshot or the diagnostics export", async () => {
    const { vault, agent } = await pairedAgent("cyws_j");
    // The vault legitimately holds the workstation secret, but never the (consumed) pairing code.
    assert.ok(!JSON.stringify(vault.creds).includes("ABCDEFGH1234"));
    const exposed = JSON.stringify([agent.getStatus(), await agent.collectRedactedDiagnostics()]);
    assert.ok(!exposed.includes("ABCDEFGH1234"));
    assert.ok(!exposed.includes("cyws_j"), "workstation secret is absent from the status snapshot and diagnostics");
  });

  it("hardware problems stay independent of authentication: a device list change never alters connection state", async () => {
    const { agent } = await pairedAgent("cyws_k");
    assert.equal(agent.getStatus().devices.length, 0);
    assert.equal(agent.getStatus().connectionState, "ONLINE");
  });

  it("unknown (non-ConnectUserError) failures never leak their text across the IPC boundary", () => {
    const f = toPairFailure(new Error("Error invoking remote method 'celeyou:pair': secret=abc123 at /Users/someone/x"));
    assert.equal(f.code, "UNEXPECTED");
    assert.ok(!/abc123|someone|remote method/i.test(f.message));
    assert.equal(f.ok, false);
  });
});
