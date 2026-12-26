/**
 * Visible-palm capture descriptor (feature vector only).
 * Not identity evidence at payment grade; used for encrypted enrollment samples.
 */

import type { CelePalmFrameSample } from "@/lib/celepalm/camera-quality";
import {
  centerRegionFill,
  laplacianSharpness,
  meanLuminance,
} from "@/lib/celepalm/camera-quality";

export const VISIBLE_PALM_DESCRIPTOR_VERSION = "visible-palm-v1" as const;

export type VisiblePalmDescriptor = {
  version: typeof VISIBLE_PALM_DESCRIPTOR_VERSION;
  palmSide: "LEFT" | "RIGHT";
  width: number;
  height: number;
  meanLuma: number;
  sharpness: number;
  centerFill: number;
  /** Normalized 16-bin luminance histogram over the palm region (sums to ~1). */
  histogram: number[];
  capturedAtIso: string;
};

export function buildCenterHistogram(frame: CelePalmFrameSample, bins = 16): number[] {
  const x0 = Math.floor(frame.width * 0.25);
  const x1 = Math.floor(frame.width * 0.75);
  const y0 = Math.floor(frame.height * 0.2);
  const y1 = Math.floor(frame.height * 0.8);
  const counts = Array.from({ length: bins }, () => 0);
  let total = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const idx = (y * frame.width + x) * 4;
      const r = frame.data[idx] ?? 0;
      const g = frame.data[idx + 1] ?? 0;
      const b = frame.data[idx + 2] ?? 0;
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const bin = Math.min(bins - 1, Math.floor((luma / 256) * bins));
      counts[bin] += 1;
      total += 1;
    }
  }
  if (total === 0) return counts.map(() => 0);
  return counts.map((c) => c / total);
}

export function buildVisiblePalmDescriptor(input: {
  frame: CelePalmFrameSample;
  palmSide: "LEFT" | "RIGHT";
  now?: Date;
}): VisiblePalmDescriptor {
  return {
    version: VISIBLE_PALM_DESCRIPTOR_VERSION,
    palmSide: input.palmSide,
    width: input.frame.width,
    height: input.frame.height,
    meanLuma: meanLuminance(input.frame),
    sharpness: laplacianSharpness(input.frame),
    centerFill: centerRegionFill(input.frame),
    histogram: buildCenterHistogram(input.frame),
    capturedAtIso: (input.now ?? new Date()).toISOString(),
  };
}

export function descriptorPassesEnrollmentQuality(descriptor: VisiblePalmDescriptor): {
  ok: boolean;
  reason?: string;
} {
  const LIGHT_MIN = 40;
  const LIGHT_MAX = 230;
  const SHARPNESS_MIN = 8;
  const CENTER_FILL_MIN = 28;
  if (descriptor.meanLuma < LIGHT_MIN || descriptor.meanLuma > LIGHT_MAX) {
    return { ok: false, reason: "INSUFFICIENT_LIGHT" };
  }
  if (descriptor.sharpness < SHARPNESS_MIN) return { ok: false, reason: "CAPTURE_QUALITY_LOW" };
  if (descriptor.centerFill < CENTER_FILL_MIN) return { ok: false, reason: "ADJUST_POSITION" };
  const histSum = descriptor.histogram.reduce((a, b) => a + b, 0);
  if (!Number.isFinite(histSum) || histSum < 0.5) return { ok: false, reason: "INVALID_DESCRIPTOR" };
  return { ok: true };
}

/** L2 distance on histogram — convenience compare only, not secure biometric matching. */
export function histogramDistance(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let sum = 0;
  for (let i = 0; i < len; i += 1) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    sum += d * d;
  }
  return Math.sqrt(sum);
}