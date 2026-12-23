import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CELEFIND_DEVICE_CLASSES,
  celefindLocationReading,
  isCeleFindDeviceClass,
} from "../celefind-devices";

describe("CeleFind device classes", () => {
  it("keeps a standard card unsupported and every tracker unverified", () => {
    const standard = CELEFIND_DEVICE_CLASSES.find((item) => item.id === "CELEYOU_STANDARD");
    assert.equal(standard?.tracking, "unsupported");
    assert.equal(standard?.premium, false);
    for (const item of CELEFIND_DEVICE_CLASSES) {
      if (item.id === "CELEYOU_STANDARD") continue;
      assert.equal(item.tracking, "unverified");
      assert.equal(item.premium, true);
    }
    assert.equal(isCeleFindDeviceClass("CELEYOU_TRACKING_CARD"), true);
    assert.equal(isCeleFindDeviceClass("FIND_MY"), false);
  });

  it("does not fabricate a location for any class", () => {
    for (const item of CELEFIND_DEVICE_CLASSES) {
      const reading = celefindLocationReading(item.id);
      assert.equal(reading.available, false);
      assert.equal(reading.latitude, null);
      assert.equal(reading.longitude, null);
      assert.equal(reading.source, "UNAVAILABLE");
    }
    assert.equal(celefindLocationReading("APPLE_FIND_MY").available, false);
  });
});
