import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  inspectCeleMeVoiceAudio,
  isAllowedCeleMeVoiceCodec,
  measureCeleMeVoiceDurationSeconds,
} from "@/lib/celeme/voice-duration";
import {
  DEFAULT_CELEME_VOICE_CONFIG,
  validateCeleMeVoiceUpload,
} from "@/lib/celeme/voice-config";

function ffmpegAvailable() {
  return spawnSync("ffmpeg", ["-version"], { encoding: "utf8" }).status === 0;
}

function writeTone(format: "webm" | "m4a" | "ogg" | "mp3", seconds: number) {
  const dir = mkdtempSync(path.join(tmpdir(), "celeme-voice-fixture-"));
  const file = path.join(dir, `tone.${format}`);
  const codec =
    format === "webm" || format === "ogg"
      ? ["-c:a", "libopus"]
      : format === "m4a"
        ? ["-c:a", "aac"]
        : ["-c:a", "libmp3lame"];
  const result = spawnSync(
    "ffmpeg",
    ["-nostdin", "-hide_banner", "-f", "lavfi", "-i", `sine=frequency=440:duration=${seconds}`, ...codec, file],
    { encoding: "utf8" }
  );
  if (result.status !== 0) {
    rmSync(dir, { recursive: true, force: true });
    throw new Error(result.stderr || "ffmpeg fixture failed");
  }
  const bytes = readFileSync(file);
  rmSync(dir, { recursive: true, force: true });
  return bytes;
}

describe("CeleMe voice duration measurement", () => {
  it("reads duration from an MP4 mvhd box", () => {
    const bytes = Buffer.alloc(32);
    bytes.write("mvhd", 4);
    bytes[8] = 0;
    bytes.writeUInt32BE(1000, 20);
    bytes.writeUInt32BE(4500, 24);
    assert.equal(measureCeleMeVoiceDurationSeconds(bytes, "audio/mp4"), 4.5);
  });

  it("reads duration from a WebM Duration element", () => {
    const bytes = Buffer.from([0x44, 0x89, 0x84, 0x45, 0x9c, 0x40, 0x00]);
    const measured = measureCeleMeVoiceDurationSeconds(bytes, "audio/webm");
    assert.ok(measured != null);
    assert.equal(Math.round(measured), 5);
  });

  it("reads duration from an MPEG Xing frame count", () => {
    const bytes = Buffer.alloc(64);
    bytes[0] = 0xff;
    bytes[1] = 0xfb;
    bytes[2] = 0x90;
    bytes[3] = 0x00;
    bytes.write("Xing", 36);
    bytes.writeUInt32BE(0x1, 40);
    bytes.writeUInt32BE(100, 44);
    const measured = measureCeleMeVoiceDurationSeconds(bytes, "audio/mpeg");
    assert.ok(measured != null);
    assert.equal(Math.round(measured * 10) / 10, 2.6);
  });

  it("returns null when the container has no duration metadata", () => {
    assert.equal(measureCeleMeVoiceDurationSeconds(Buffer.from("not-audio"), "audio/mpeg"), null);
  });

  it("rejects a voice upload when measured container duration exceeds the admin limit", () => {
    const bytes = Buffer.alloc(32);
    bytes.write("mvhd", 4);
    bytes[8] = 0;
    bytes.writeUInt32BE(1000, 20);
    bytes.writeUInt32BE(45000, 24);
    const measured = measureCeleMeVoiceDurationSeconds(bytes, "audio/mp4");
    assert.equal(measured, 45);
    const result = validateCeleMeVoiceUpload({
      config: { ...DEFAULT_CELEME_VOICE_CONFIG, maxDurationSeconds: 30 },
      mimeType: "audio/mp4",
      sizeBytes: bytes.length,
      durationSeconds: 12,
      measuredDurationSeconds: measured,
      purpose: "voice",
    });
    assert.equal(result.ok, false);
  });

  it("does not accept a client-reported duration without a server measurement", () => {
    const result = validateCeleMeVoiceUpload({
      config: DEFAULT_CELEME_VOICE_CONFIG,
      mimeType: "audio/webm",
      sizeBytes: 1200,
      durationSeconds: 8,
      measuredDurationSeconds: null,
      purpose: "voice",
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.reason, "Voice message duration could not be verified.");
    }
  });

  it("decodes a real recording when container metadata is absent", async (t) => {
    if (!ffmpegAvailable()) {
      t.skip("ffmpeg is required for decoded duration evidence");
      return;
    }
    const bytes = writeTone("webm", 2);
    const inspected = await inspectCeleMeVoiceAudio(bytes, "audio/webm");
    assert.ok(inspected.durationSeconds != null);
    assert.ok(inspected.durationSeconds >= 1.5 && inspected.durationSeconds <= 3);
    assert.equal(isAllowedCeleMeVoiceCodec("audio/webm", inspected.codec), true);
    const accepted = validateCeleMeVoiceUpload({
      config: DEFAULT_CELEME_VOICE_CONFIG,
      mimeType: "audio/webm",
      sizeBytes: bytes.length,
      durationSeconds: 1,
      measuredDurationSeconds: inspected.durationSeconds,
      purpose: "voice",
    });
    assert.equal(accepted.ok, true);
  });

  it("rejects a malformed audio payload instead of trusting the client duration", async () => {
    const inspected = await inspectCeleMeVoiceAudio(Buffer.from("not-an-audio-file"), "audio/webm");
    assert.equal(inspected.durationSeconds, null);
    const rejected = validateCeleMeVoiceUpload({
      config: DEFAULT_CELEME_VOICE_CONFIG,
      mimeType: "audio/webm",
      sizeBytes: 18,
      durationSeconds: 4,
      measuredDurationSeconds: inspected.durationSeconds,
      purpose: "voice",
    });
    assert.equal(rejected.ok, false);
  });
});
