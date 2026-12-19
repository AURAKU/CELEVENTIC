/**
 * Server-side CeleMe voice inspection.
 * Codec and format must be identified by host FFmpeg/ffprobe inspection.
 * Decoded duration is preferred. Container duration is accepted only after
 * that inspection identifies the recording. Hosts that cannot identify
 * codec or duration fail closed. Client-reported duration is never
 * authoritative. Inspection keeps size, time, and duration caps and does
 * not spawn a shell.
 */

import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export type CeleMeVoiceInspectMethod = "container" | "ffprobe" | "ffmpeg" | "unavailable";

export type CeleMeVoiceInspection = {
  durationSeconds: number | null;
  codec: string | null;
  format: string | null;
  method: CeleMeVoiceInspectMethod;
};

const PROBE_TIMEOUT_MS = 5_000;
const MAX_INSPECT_SECONDS = 602;
const ALLOWED_CODECS: Record<string, readonly string[]> = {
  "audio/webm": ["opus", "vorbis"],
  "audio/ogg": ["opus", "vorbis"],
  "audio/mp4": ["aac", "mp4a"],
  "audio/mpeg": ["mp3", "mp3float"],
};

const EXT_BY_MIME: Record<string, string> = {
  "audio/webm": ".webm",
  "audio/ogg": ".ogg",
  "audio/mp4": ".m4a",
  "audio/mpeg": ".mp3",
};

export function measureCeleMeVoiceDurationSeconds(
  bytes: Buffer,
  mimeType: string
): number | null {
  if (!bytes.length) return null;
  if (mimeType === "audio/mp4" || mimeType === "video/mp4") {
    return readMp4DurationSeconds(bytes);
  }
  if (mimeType === "audio/webm" || mimeType === "video/webm") {
    return readWebmDurationSeconds(bytes);
  }
  if (mimeType === "audio/ogg") {
    return readOggDurationSeconds(bytes);
  }
  if (mimeType === "audio/mpeg") {
    return readMpegDurationSeconds(bytes);
  }
  return null;
}

export function isAllowedCeleMeVoiceCodec(mimeType: string, codec: string | null): boolean {
  if (!codec) return false;
  const allowed = ALLOWED_CODECS[mimeType];
  if (!allowed) return false;
  return allowed.includes(codec.toLowerCase());
}

export async function inspectCeleMeVoiceAudio(
  bytes: Buffer,
  mimeType: string
): Promise<CeleMeVoiceInspection> {
  const containerDuration = measureCeleMeVoiceDurationSeconds(bytes, mimeType);
  const decoded = await decodeCeleMeVoiceAudio(bytes, mimeType);
  if (!decoded.codec) {
    return {
      durationSeconds: null,
      codec: null,
      format: decoded.format,
      method: decoded.method === "unavailable" ? "unavailable" : decoded.method,
    };
  }
  if (decoded.durationSeconds != null) {
    return decoded;
  }
  // Container duration is usable only after server inspection identified the codec.
  if (containerDuration != null && decoded.format) {
    return {
      durationSeconds: containerDuration,
      codec: decoded.codec,
      format: decoded.format,
      method: "container",
    };
  }
  return {
    durationSeconds: null,
    codec: decoded.codec,
    format: decoded.format,
    method: decoded.method,
  };
}

async function decodeCeleMeVoiceAudio(
  bytes: Buffer,
  mimeType: string
): Promise<CeleMeVoiceInspection> {
  const ext = EXT_BY_MIME[mimeType] ?? ".bin";
  const dir = await mkdtemp(path.join(tmpdir(), "celeme-voice-"));
  const file = path.join(dir, `upload${ext}`);
  try {
    await writeFile(file, bytes);
    const probed = await probeWithFfprobe(file);
    if (probed.durationSeconds != null) {
      return { ...probed, method: "ffprobe" };
    }
    const decoded = await decodeWithFfmpeg(file);
    if (decoded != null) {
      return {
        durationSeconds: decoded,
        codec: probed.codec,
        format: probed.format,
        method: "ffmpeg",
      };
    }
    return {
      durationSeconds: null,
      codec: probed.codec,
      format: probed.format,
      method: probed.method,
    };
  } catch {
    return { durationSeconds: null, codec: null, format: null, method: "unavailable" };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function probeWithFfprobe(file: string): Promise<CeleMeVoiceInspection> {
  const result = await runLimited("ffprobe", [
    "-v",
    "error",
    "-print_format",
    "json",
    "-show_format",
    "-show_streams",
    "-analyzeduration",
    "2000000",
    "-probesize",
    "2000000",
    file,
  ]);
  if (!result || result.code !== 0) {
    return {
      durationSeconds: null,
      codec: null,
      format: null,
      method: result ? "ffprobe" : "unavailable",
    };
  }
  try {
    const parsed = JSON.parse(result.stdout) as {
      format?: { duration?: string; format_name?: string };
      streams?: Array<{ codec_type?: string; codec_name?: string; duration?: string }>;
    };
    const audio = parsed.streams?.find((stream) => stream.codec_type === "audio") ?? null;
    const video = parsed.streams?.find((stream) => stream.codec_type === "video") ?? null;
    if (video) {
      return { durationSeconds: null, codec: null, format: parsed.format?.format_name ?? null, method: "ffprobe" };
    }
    const duration = firstPositiveNumber(audio?.duration, parsed.format?.duration);
    return {
      durationSeconds: duration,
      codec: audio?.codec_name ?? null,
      format: parsed.format?.format_name ?? null,
      method: "ffprobe",
    };
  } catch {
    return { durationSeconds: null, codec: null, format: null, method: "ffprobe" };
  }
}

async function decodeWithFfmpeg(file: string): Promise<number | null> {
  const result = await runLimited("ffmpeg", [
    "-nostdin",
    "-hide_banner",
    "-i",
    file,
    "-t",
    String(MAX_INSPECT_SECONDS),
    "-vn",
    "-f",
    "null",
    "-",
  ]);
  if (!result || result.code !== 0) return null;
  const matches = [...result.stderr.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
  const last = matches.at(-1);
  if (!last) return null;
  const hours = Number(last[1]);
  const minutes = Number(last[2]);
  const seconds = Number(last[3]);
  const duration = hours * 3600 + minutes * 60 + seconds;
  if (!Number.isFinite(duration) || duration <= 0) return null;
  return duration;
}

function firstPositiveNumber(...values: Array<string | undefined>): number | null {
  for (const value of values) {
    if (value == null || value === "N/A") continue;
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function runLimited(
  command: string,
  args: string[]
): Promise<{ code: number | null; stdout: string; stderr: string } | null> {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
    }, PROBE_TIMEOUT_MS);
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
      if (stdout.length > 64_000) child.kill("SIGKILL");
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
      if (stderr.length > 64_000) child.kill("SIGKILL");
    });
    child.on("error", () => {
      clearTimeout(timer);
      resolve(null);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
}

const MPEG1_L3_BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const MPEG2_L3_BITRATES = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const MPEG1_SAMPLE_RATES = [44100, 48000, 32000];
const MPEG2_SAMPLE_RATES = [22050, 24000, 16000];
const MPEG25_SAMPLE_RATES = [11025, 12000, 8000];

function readMpegDurationSeconds(bytes: Buffer): number | null {
  let offset = 0;
  if (bytes.length >= 10 && bytes.toString("ascii", 0, 3) === "ID3") {
    const size =
      ((bytes[6] & 0x7f) << 21) |
      ((bytes[7] & 0x7f) << 14) |
      ((bytes[8] & 0x7f) << 7) |
      (bytes[9] & 0x7f);
    offset = 10 + size;
  }
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] === 0xff && (bytes[offset + 1] & 0xe0) === 0xe0) break;
    offset += 1;
  }
  if (offset + 4 > bytes.length) return null;

  const header = bytes.readUInt32BE(offset);
  const versionBits = (header >> 19) & 0b11;
  const layerBits = (header >> 17) & 0b11;
  const bitrateIndex = (header >> 12) & 0b1111;
  const sampleIndex = (header >> 10) & 0b11;
  const channelMode = (header >> 6) & 0b11;
  if (layerBits !== 0b01 || bitrateIndex === 0 || bitrateIndex === 15 || sampleIndex === 3) {
    return null;
  }

  const mpeg1 = versionBits === 0b11;
  const sampleRate = mpeg1
    ? MPEG1_SAMPLE_RATES[sampleIndex]
    : versionBits === 0b10
      ? MPEG2_SAMPLE_RATES[sampleIndex]
      : MPEG25_SAMPLE_RATES[sampleIndex];
  const bitrateKbps = mpeg1 ? MPEG1_L3_BITRATES[bitrateIndex] : MPEG2_L3_BITRATES[bitrateIndex];
  if (!sampleRate || !bitrateKbps) return null;

  const samplesPerFrame = mpeg1 ? 1152 : 576;
  const sideInfo = mpeg1 ? (channelMode === 0b11 ? 17 : 32) : channelMode === 0b11 ? 9 : 17;
  const xingOffset = offset + 4 + sideInfo;
  if (xingOffset + 12 <= bytes.length) {
    const tag = bytes.toString("ascii", xingOffset, xingOffset + 4);
    if (tag === "Xing" || tag === "Info") {
      const flags = bytes.readUInt32BE(xingOffset + 4);
      if (flags & 0x1) {
        const frames = bytes.readUInt32BE(xingOffset + 8);
        if (frames > 0) return (frames * samplesPerFrame) / sampleRate;
      }
    }
  }

  const audioBytes = Math.max(0, bytes.length - offset);
  if (!audioBytes) return null;
  return (audioBytes * 8) / (bitrateKbps * 1000);
}

function readMp4DurationSeconds(bytes: Buffer): number | null {
  const marker = Buffer.from("mvhd");
  const idx = bytes.indexOf(marker);
  if (idx < 0 || idx + 24 > bytes.length) return null;
  const version = bytes[idx + 4];
  if (version === 0) {
    const timescale = bytes.readUInt32BE(idx + 16);
    const duration = bytes.readUInt32BE(idx + 20);
    if (!timescale) return null;
    return duration / timescale;
  }
  if (version === 1) {
    if (idx + 36 > bytes.length) return null;
    const timescale = bytes.readUInt32BE(idx + 24);
    const duration = Number(bytes.readBigUInt64BE(idx + 28));
    if (!timescale) return null;
    return duration / timescale;
  }
  return null;
}

function readWebmDurationSeconds(bytes: Buffer): number | null {
  for (let i = 0; i < bytes.length - 4; i += 1) {
    if (bytes[i] !== 0x44 || bytes[i + 1] !== 0x89) continue;
    const sizeByte = bytes[i + 2];
    if (sizeByte === 0x84 && i + 7 <= bytes.length) {
      const value = bytes.readFloatBE(i + 3);
      if (Number.isFinite(value) && value > 0) return value / 1000;
    }
    if (sizeByte === 0x88 && i + 11 <= bytes.length) {
      const value = bytes.readDoubleBE(i + 3);
      if (Number.isFinite(value) && value > 0) return value / 1000;
    }
  }
  return null;
}

function readOggDurationSeconds(bytes: Buffer): number | null {
  let offset = 0;
  let lastGranule = 0;
  let sampleRate = 0;
  while (offset + 27 <= bytes.length) {
    if (bytes.toString("ascii", offset, offset + 4) !== "OggS") break;
    const granule = Number(bytes.readBigUInt64LE(offset + 6));
    const segments = bytes[offset + 26] ?? 0;
    const tableStart = offset + 27;
    const tableEnd = tableStart + segments;
    if (tableEnd > bytes.length) break;
    let payload = 0;
    for (let i = tableStart; i < tableEnd; i += 1) payload += bytes[i] ?? 0;
    const payloadStart = tableEnd;
    const payloadEnd = payloadStart + payload;
    if (payloadEnd > bytes.length) break;
    if (!sampleRate && payload >= 16) {
      const head = bytes.toString("ascii", payloadStart, payloadStart + 8);
      if (head === "OpusHead") sampleRate = 48000;
      if (bytes[payloadStart] === 1 && bytes.toString("ascii", payloadStart + 1, payloadStart + 7) === "vorbis") {
        sampleRate = bytes.readUInt32LE(payloadStart + 12);
      }
    }
    if (granule > lastGranule) lastGranule = granule;
    offset = payloadEnd;
  }
  if (!sampleRate || !lastGranule) return null;
  return lastGranule / sampleRate;
}
