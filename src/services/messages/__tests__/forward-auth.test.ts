import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

describe("CeleMe forwarding authorization", () => {
  it("requires access to the source message and the target conversation", () => {
    const src = readFileSync(path.join(process.cwd(), "src/services/messages/message.service.ts"), "utf8");
    const forward = src.slice(src.indexOf("async forwardMessage"));
    assert.match(forward, /userCanAccessMessage/);
    assert.match(forward, /assertThreadAccess/);
    assert.match(forward, /forwardedFromMessageId: source.id/);
    assert.match(forward, /allowAccessibleAttachment/);
  });

  it("forward route authenticates and rate-limits", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/api/messages/forward/route.ts"), "utf8");
    assert.match(src, /getSession/);
    assert.match(src, /rateLimit\(`celeme:forward:/);
    assert.match(src, /forwardMessage/);
  });
});
