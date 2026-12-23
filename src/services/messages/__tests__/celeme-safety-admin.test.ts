import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

describe("CeleMe safety and thread authorization", () => {
  it("requires conversation access before a report or thread preference is stored", () => {
    const src = readFileSync(path.join(process.cwd(), "src/services/messages/message.service.ts"), "utf8");
    assert.match(src, /async assertThreadAccess/);
    const report = src.slice(src.indexOf("async reportSafety"));
    assert.match(report, /userCanAccessMessage/);
    assert.match(report, /assertThreadAccess/);
    const prefs = src.slice(src.indexOf("async setThreadPreference"));
    assert.ok(prefs.indexOf("assertThreadAccess") < prefs.indexOf("celeMeThreadPreference.upsert"));
    const typing = src.slice(src.indexOf("async emitTyping"));
    assert.ok(typing.indexOf("assertThreadAccess") < typing.indexOf("enqueueOutboxEvent"));
  });

  it("admin reports route never selects a private message body", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/api/admin/celeme/reports/route.ts"), "utf8");
    assert.match(src, /requireAdminSession/);
    assert.match(src, /unrestrictedPrivateMessages: false/);
    assert.match(src, /messageBody: null/);
    assert.equal(src.includes("userMessage.find"), false);
    assert.equal(/body:\s*true/.test(src), false);
  });

  it("calls route stays unavailable", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/api/messages/calls/route.ts"), "utf8");
    assert.match(src, /status: 501/);
    assert.match(src, /CM4_INFRASTRUCTURE_REQUIRED/);
    assert.match(src, /mediaConnected: false/);
    assert.equal(src.includes("connected: true"), false);
  });
});
