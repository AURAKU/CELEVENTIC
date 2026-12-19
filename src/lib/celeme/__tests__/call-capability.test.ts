import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getCeleMeCallCapability,
  requireCeleMeCallingCustomerAvailable,
} from "@/lib/celeme/call-capability";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("CeleMe call capability", () => {
  it("stays unavailable until calling is explicitly enabled", () => {
    const capability = getCeleMeCallCapability({});
    assert.equal(capability.available, false);
    assert.equal(capability.reason, "CM4_INFRASTRUCTURE_REQUIRED");
    assert.equal(capability.e2eeClaimed, false);
    assert.deepEqual(capability.iceServers, []);
    assert.throws(
      () => requireCeleMeCallingCustomerAvailable({}),
      /CeleMe calling is not available/
    );
  });

  it("allows one-to-one acceptance when enabled and still requires SFU for groups", () => {
    const deferred = getCeleMeCallCapability({
      CELEME_CALLS_ENABLED: "true",
      CELEME_STUN_URLS: "stun:stun.example:3478",
    });
    assert.equal(deferred.available, false);
    assert.equal(deferred.reason, "DEFERRED_NOT_AVAILABLE_TO_CUSTOMERS");
    const oneToOne = getCeleMeCallCapability({
      CELEME_CALLS_ENABLED: "true",
      CELEME_CALLS_FOUNDER_ACTIVATION: "APPROVED",
      CELEME_STUN_URLS: "stun:stun.example:3478",
    });
    assert.equal(oneToOne.oneToOneAvailable, true);
    assert.equal(oneToOne.groupAvailable, false);
    assert.equal(oneToOne.reason, "READY_FOR_ONE_TO_ONE_DEVICE_ACCEPTANCE");
    const groupReady = getCeleMeCallCapability({
      CELEME_CALLS_ENABLED: "true",
      CELEME_CALLS_FOUNDER_ACTIVATION: "APPROVED",
      CELEME_STUN_URLS: "stun:stun.example:3478",
      CELEME_TURN_URLS: "turn:turn.example:3478",
      CELEME_SFU_URL: "https://sfu.example",
    });
    assert.equal(groupReady.groupAvailable, true);
    assert.equal(groupReady.e2eeClaimed, false);
    assert.equal(
      groupReady.iceServers.some((server) => Boolean(server.credential)),
      false
    );
    assert.equal(groupReady.turnBrowserCredentials, "withheld_long_lived");
  });

  it("never copies long-lived TURN secrets to browser ICE servers", () => {
    const capability = getCeleMeCallCapability(
      {
        CELEME_CALLS_ENABLED: "true",
        CELEME_CALLS_FOUNDER_ACTIVATION: "APPROVED",
        CELEME_TURN_URLS: "turn:turn.example:3478",
        CELEME_TURN_USERNAME: "long-lived-user",
        CELEME_TURN_CREDENTIAL: "long-lived-secret",
      },
      { actorUserId: "user-1" }
    );
    assert.equal(
      capability.iceServers.some(
        (server) => server.username === "long-lived-user" || server.credential === "long-lived-secret"
      ),
      false
    );
    assert.equal(capability.turnBrowserCredentials, "withheld_long_lived");
  });

  it("mints short-lived TURN REST credentials for the signed-in actor", () => {
    const capability = getCeleMeCallCapability(
      {
        CELEME_CALLS_ENABLED: "true",
        CELEME_CALLS_FOUNDER_ACTIVATION: "APPROVED",
        CELEME_TURN_URLS: "turn:turn.example:3478",
        CELEME_TURN_REST_SECRET: "turn-rest-test-secret",
      },
      { actorUserId: "user-42", nowMs: Date.UTC(2026, 11, 18, 12, 0, 0) }
    );
    const turn = capability.iceServers.find((server) => String(server.urls).startsWith("turn:"));
    assert.equal(turn?.username?.endsWith(":user-42"), true);
    assert.equal(Boolean(turn?.credential), true);
    assert.equal(capability.turnBrowserCredentials, "short_lived");
  });

  it("call route never treats signaling as a connected call", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/api/messages/calls/route.ts"), "utf8");
    assert.match(src, /status: 501/);
    assert.match(src, /mediaConnected: false/);
    assert.match(src, /inviteCall/);
    assert.equal(src.includes("connected: true"), false);
  });

  it("hides customer-facing calling controls until calling is enabled", () => {
    const src = readFileSync(path.join(process.cwd(), "src/components/messages/celeme-call-panel.tsx"), "utf8");
    assert.match(src, /if \(!capability\?\.available\) \{\s*return null;/);
    assert.match(src, /startCall\("audio"\)/);
    assert.match(src, /startCall\("video"\)/);
  });

  it("does not mount preserved calling controls on the current customer inbox", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/dashboard/messages/messages-client.tsx"), "utf8");
    assert.equal(src.includes("CeleMeCallPanel"), false);
    assert.equal(src.includes("/api/messages/calls"), false);
    assert.match(src, /CeleMeVoiceRecorder/);
  });
});
