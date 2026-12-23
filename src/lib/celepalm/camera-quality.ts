/**
 * Capture-quality heuristics for CelePalm camera preview.
 * Lighting, blur, motion, and framing are guidance only.
 * They are not palm-print, palm-vein, liveness, or identity evidence.
 */

import type { CelePalmCameraState } from "../../../packages/contracts/src/celepalm";

export type CelePalmFrameSample = {
  width: number;
  height: number;
  data: ArrayLike<number>;
};

export type CelePalmQualityAssessment = {
  lightingOk: boolean;
  sharpnessOk: boolean;
  motionLow: boolean;
  framingOk: boolean;
  meanLuma: number;
  sharpness: number;
  motion: number;
  centerFill: number;
  identityVerified: false;
  handLandmarksUsed: false;
  guidanceState: CelePalmCameraState;
};

const LIGHT_MIN = 40;
const LIGHT_MAX = 230;
const SHARPNESS_MIN = 8;
const MOTION_MAX = 18;
const CENTER_FILL_MIN = 28;

function lumaAt(data: ArrayLike<number>, index: number): number {
  const r = data[index] ?? 0;
  const g = data[index + 1] ?? 0;
  const b = data[index + 2] ?? 0;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function meanLuminance(frame: CelePalmFrameSample): number {
  const pixels = Math.max(1, frame.width * frame.height);
  let sum = 0;
  for (let i = 0; i < pixels; i += 1) {
    sum += lumaAt(frame.data, i * 4);
  }
  return sum / pixels;
}

export function laplacianSharpness(frame: CelePalmFrameSample): number {
  const { width, height, data } = frame;
  if (width < 3 || height < 3) return 0;
  let sum = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = (y * width + x) * 4;
      const center = lumaAt(data, i);
      const lap =
        lumaAt(data, i - 4) +
        lumaAt(data, i + 4) +
        lumaAt(data, i - width * 4) +
        lumaAt(data, i + width * 4) -
        4 * center;
      sum += lap * lap;
      count += 1;
    }
  }
  return count === 0 ? 0 : Math.sqrt(sum / count);
}

export function frameMotion(previous: CelePalmFrameSample | null, current: CelePalmFrameSample): number {
  if (!previous || previous.width !== current.width || previous.height !== current.height) return 0;
  const pixels = current.width * current.height;
  let sum = 0;
  const step = Math.max(1, Math.floor(pixels / 800));
  let count = 0;
  for (let p = 0; p < pixels; p += step) {
    sum += Math.abs(lumaAt(current.data, p * 4) - lumaAt(previous.data, p * 4));
    count += 1;
  }
  return count === 0 ? 0 : sum / count;
}

export function centerRegionFill(frame: CelePalmFrameSample): number {
  const x0 = Math.floor(frame.width * 0.25);
  const x1 = Math.floor(frame.width * 0.75);
  const y0 = Math.floor(frame.height * 0.2);
  const y1 = Math.floor(frame.height * 0.8);
  let sum = 0;
  let count = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      sum += lumaAt(frame.data, (y * frame.width + x) * 4);
      count += 1;
    }
  }
  return count === 0 ? 0 : sum / count;
}

export function assessCelePalmCaptureQuality(input: {
  frame: CelePalmFrameSample;
  previousFrame?: CelePalmFrameSample | null;
}): CelePalmQualityAssessment {
  const meanLuma = meanLuminance(input.frame);
  const sharpness = laplacianSharpness(input.frame);
  const motion = frameMotion(input.previousFrame ?? null, input.frame);
  const centerFill = centerRegionFill(input.frame);
  const lightingOk = meanLuma >= LIGHT_MIN && meanLuma <= LIGHT_MAX;
  const sharpnessOk = sharpness >= SHARPNESS_MIN;
  const motionLow = motion <= MOTION_MAX;
  const framingOk = centerFill >= CENTER_FILL_MIN;

  let guidanceState: CelePalmCameraState = "READY_FOR_CAPTURE";
  if (!lightingOk) guidanceState = "INSUFFICIENT_LIGHT";
  else if (!sharpnessOk) guidanceState = "CAPTURE_QUALITY_LOW";
  else if (!motionLow || !framingOk) guidanceState = "ADJUST_POSITION";
  else guidanceState = "READY_FOR_CAPTURE";

  return {
    lightingOk,
    sharpnessOk,
    motionLow,
    framingOk,
    meanLuma,
    sharpness,
    motion,
    centerFill,
    identityVerified: false,
    handLandmarksUsed: false,
    guidanceState,
  };
}

export function sampleVideoFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  maxWidth = 160
): CelePalmFrameSample | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  const scale = Math.min(1, maxWidth / video.videoWidth);
  const width = Math.max(8, Math.round(video.videoWidth * scale));
  const height = Math.max(8, Math.round(video.videoHeight * scale));
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, width, height);
  const image = ctx.getImageData(0, 0, width, height);
  return { width, height, data: image.data };
}
