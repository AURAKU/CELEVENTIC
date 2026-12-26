import assert from "node:assert/strict";
import { describe, it } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { PRIVATE_MEDIA_MAX_BYTES } from "../private-media";

describe("CM-1–3 CeleMe capability surfaces", () => {
  it("private media allowlist covers image, document, audio and video", () => {
    for (const mime of [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
      "audio/webm",
      "audio/mpeg",
      "audio/ogg",
      "audio/mp4",
      "video/mp4",
      "video/webm",
    ]) {
      assert.ok(PRIVATE_MEDIA_MAX_BYTES[mime] > 0, `missing ${mime}`);
    }
  });

  it("CM API routes exist for react, typing, prefs, groups, message, presence, calls, search, media", () => {
    const root = path.join(process.cwd(), "src/app/api/messages");
    for (const rel of [
      "react/route.ts",
      "typing/route.ts",
      "thread-prefs/route.ts",
      "groups/route.ts",
      "message/route.ts",
      "presence/route.ts",
      "calls/route.ts",
      "search/route.ts",
      "media/route.ts",
      "share-celeyou-card/route.ts",
      "disappear/route.ts",
    ]) {
      assert.ok(fs.existsSync(path.join(root, rel)), `missing ${rel}`);
    }
  });

  it("CM-4 calling route is honest unavailable (501 path present in source)", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/messages/calls/route.ts"),
      "utf8"
    );
    assert.match(src, /CM4_INFRASTRUCTURE_REQUIRED/);
    assert.match(src, /status: 501/);
  });

  it("realtime hook reconnects via EventSource", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/use-celeme-realtime.ts"),
      "utf8"
    );
    assert.match(src, /EventSource/);
    assert.match(src, /retryTimer/);
    assert.match(src, /celeme\./);
  });
});
