import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCenterHistogram,
  buildVisiblePalmDescriptor,
  descriptorPassesEnrollmentQuality,
  histogramDistance,
  type VisiblePalmDescriptor,
} from "@/lib/celepalm/camera-descriptor";
import type { CelePalmFrameSample } from "@/lib/celepalm/camera-quality";

function syntheticFrame(luma = 120): CelePalmFrameSample {
  const width = 32;
  const height = 48;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const base = (y * width + x) * 4;
      const inCenter = x > 6 && x < 26 && y > 8 && y < 40;
      const v = inCenter ? luma + ((x + y) % 5) * 8 : Math.max(20, luma - 40);
      data[base] = v;
      data[base + 1] = v;
      data[base + 2] = v;
      data[base + 3] = 255;
    }
  }
  return { width, height, data };
}

describe("CelePalm camera descriptor", () => {
  it("builds histogram and passes quality for a centered lit frame", () => {
    const frame = syntheticFrame(130);
    const hist = buildCenterHistogram(frame);
    assert.equal(hist.length, 16);
    const desc = buildVisiblePalmDescriptor({ frame, palmSide: "LEFT" });
    const q = descriptorPassesEnrollmentQuality(desc);
    assert.equal(q.ok, true);
  });

  it("refuses too-dark descriptors", () => {
    const frame = syntheticFrame(10);
    const desc = buildVisiblePalmDescriptor({ frame, palmSide: "RIGHT" });
    const q = descriptorPassesEnrollmentQuality(desc);
    assert.equal(q.ok, false);
  });

  it("histogram distance is zero for identical samples", () => {
    const a = buildVisiblePalmDescriptor({ frame: syntheticFrame(), palmSide: "LEFT" });
    const b = buildVisiblePalmDescriptor({ frame: syntheticFrame(), palmSide: "LEFT" });
    assert.equal(histogramDistance(a.histogram, b.histogram), 0);
  });
});