/**
 * CeleMe voice-message configuration.
 * Reuses AdminSetting. Does not invent subscription prices.
 * Missing stored values use the documented defaults. Invalid stored values
 * fail closed by disabling voice messages. Writes are rejected unless they
 * match the typed schema.
 */

import { prisma } from "@/lib/prisma";
import { z } from "zod";

export const CELEME_VOICE_SETTING_KEY = "celeme.voice.config";

export const CELEME_VOICE_ALLOWED_MIME_TYPES = [
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/mpeg",
] as const;

export type CeleMeVoiceMimeType = (typeof CELEME_VOICE_ALLOWED_MIME_TYPES)[number];

export type CeleMeVoiceConfig = {
  enabled: boolean;
  maxDurationSeconds: number;
  maxBytes: number;
  allowedMimeTypes: CeleMeVoiceMimeType[];
  transcriptionEnabled: false;
  translationEnabled: false;
  retentionDays: number | null;
};

export const DEFAULT_CELEME_VOICE_CONFIG: CeleMeVoiceConfig = {
  enabled: true,
  maxDurationSeconds: 120,
  maxBytes: 10 * 1024 * 1024,
  allowedMimeTypes: [...CELEME_VOICE_ALLOWED_MIME_TYPES],
  transcriptionEnabled: false,
  translationEnabled: false,
  retentionDays: null,
};

const voiceConfigSchema = z.object({
  enabled: z.boolean(),
  maxDurationSeconds: z.number().int().min(1).max(600),
  maxBytes: z.number().int().min(16_384).max(10 * 1024 * 1024),
  allowedMimeTypes: z
    .array(z.enum(CELEME_VOICE_ALLOWED_MIME_TYPES))
    .min(1)
    .max(CELEME_VOICE_ALLOWED_MIME_TYPES.length),
  transcriptionEnabled: z.literal(false),
  translationEnabled: z.literal(false),
  retentionDays: z.number().int().min(1).max(3650).nullable(),
});

export function parseCeleMeVoiceConfig(raw: unknown): CeleMeVoiceConfig {
  if (raw == null) return DEFAULT_CELEME_VOICE_CONFIG;
  const parsed = voiceConfigSchema.safeParse({
    ...DEFAULT_CELEME_VOICE_CONFIG,
    ...(typeof raw === "object" ? raw : {}),
    transcriptionEnabled: false,
    translationEnabled: false,
  });
  if (!parsed.success) return { ...DEFAULT_CELEME_VOICE_CONFIG, enabled: false };
  return parsed.data;
}

export function assertCeleMeVoiceConfigWrite(raw: unknown): CeleMeVoiceConfig {
  return voiceConfigSchema.parse({
    ...DEFAULT_CELEME_VOICE_CONFIG,
    ...(raw && typeof raw === "object" ? raw : {}),
    transcriptionEnabled: false,
    translationEnabled: false,
  });
}

export async function getCeleMeVoiceConfig(): Promise<CeleMeVoiceConfig> {
  try {
    const row = await prisma.adminSetting.findUnique({
      where: { key: CELEME_VOICE_SETTING_KEY },
    });
    if (!row?.value) return DEFAULT_CELEME_VOICE_CONFIG;
    return parseCeleMeVoiceConfig(row.value);
  } catch {
    return { ...DEFAULT_CELEME_VOICE_CONFIG, enabled: false };
  }
}

export async function saveCeleMeVoiceConfig(raw: unknown): Promise<CeleMeVoiceConfig> {
  const value = assertCeleMeVoiceConfigWrite(raw);
  await prisma.adminSetting.upsert({
    where: { key: CELEME_VOICE_SETTING_KEY },
    update: { value, category: "celeme" },
    create: { key: CELEME_VOICE_SETTING_KEY, value, category: "celeme" },
  });
  return value;
}

export function validateCeleMeVoiceUpload(input: {
  config: CeleMeVoiceConfig;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number | null;
  measuredDurationSeconds?: number | null;
  purpose: string | null;
}): { ok: true } | { ok: false; reason: string } {
  const isVoice = input.purpose === "voice" || input.mimeType.startsWith("audio/");
  if (!isVoice) return { ok: true };
  if (!input.config.enabled) {
    return { ok: false, reason: "Voice messages are not available." };
  }
  if (!input.config.allowedMimeTypes.includes(input.mimeType as CeleMeVoiceMimeType)) {
    return { ok: false, reason: "This audio format is not allowed for voice messages." };
  }
  if (input.sizeBytes > input.config.maxBytes) {
    return { ok: false, reason: "Voice message exceeds the maximum upload size." };
  }
  const measured =
    input.measuredDurationSeconds != null && Number.isFinite(input.measuredDurationSeconds)
      ? input.measuredDurationSeconds
      : null;
  if (measured == null) {
    return { ok: false, reason: "Voice message duration could not be verified." };
  }
  if (measured < 0.4 || measured > input.config.maxDurationSeconds + 1) {
    return { ok: false, reason: "Voice message duration is outside the allowed limit." };
  }
  return { ok: true };
}
