import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCeleMeCallCapability } from "@/lib/celeme/call-capability";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("CeleMe call capability", () => {
  it("stays unavailable until calling is explicitly enabled", () => {
    const capability = getCeleMeCallCapability({});
    assert.equal(capability.available, false);
    assert.equal(capability.reason, "CM4_INFRASTRUCTURE_REQUIRED");
    assert.equal(capability.e2eeClaimed, false);
    assert.deepEqual(capability.iceServers, []);
  });

  it("allows one-to-one acceptance when enabled and still requires SFU for groups", () => {
    const oneToOne = getCeleMeCallCapability({
      CELEME_CALLS_ENABLED: "true",
      CELEME_STUN_URLS: "stun:stun.example:3478",
    });
    assert.equal(oneToOne.oneToOneAvailable, true);
    assert.equal(oneToOne.groupAvailable, false);
    assert.equal(oneToOne.reason, "READY_FOR_ONE_TO_ONE_DEVICE_ACCEPTANCE");
    const groupReady = getCeleMeCallCapability({
      CELEME_CALLS_ENABLED: "true",
      CELEME_STUN_URLS: "stun:stun.example:3478",
      CELEME_TURN_URLS: "turn:turn.example:3478",
      CELEME_SFU_URL: "https://sfu.example",
    });
    assert.equal(groupReady.groupAvailable, true);
    assert.equal(groupReady.e2eeClaimed, false);
  });

  it("call route never treats signaling as a connected call", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/api/messages/calls/route.ts"), "utf8");
    assert.match(src, /status: 501/);
    assert.match(src, /mediaConnected: false/);
    assert.match(src, /inviteCall/);
    assert.equal(src.includes("connected: true"), false);
  });
});
