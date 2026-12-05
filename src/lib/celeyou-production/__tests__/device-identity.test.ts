import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  dedupeReportedDevices,
  isStableTransportId,
  isUnstableTransportId,
  selectSupersededDeviceIds,
} from "../device-identity";

const stable = { adapterType: "usb-hid", transportId: "hid://0416:8020:HF5259855F", vendorId: "0416", productId: "8020" };
const unstableHid = { adapterType: "usb-hid", transportId: "DevSrvsID:4295490973", vendorId: "0416", productId: "8020" };
const nativeUsb = { adapterType: "native-usb", transportId: "usb://1:4:0416:8020", vendorId: "0416", productId: "8020" };
const pcsc = { adapterType: "pcsc", transportId: "ACS ACR122U 00 00", vendorId: "072f", productId: "2200" };

describe("device identity classification", () => {
  it("recognises stable and unstable transport ids", () => {
    assert.equal(isStableTransportId(stable.transportId), true);
    assert.equal(isStableTransportId(unstableHid.transportId), false);
    assert.equal(isUnstableTransportId(unstableHid.transportId), true);
    assert.equal(isUnstableTransportId(nativeUsb.transportId), true);
    assert.equal(isUnstableTransportId(stable.transportId), false);
    assert.equal(isUnstableTransportId("hid://0416:8020:"), false);
  });
});

describe("dedupeReportedDevices", () => {
  it("keeps only the stable report when the same model is also seen via unstable paths", () => {
    const out = dedupeReportedDevices([unstableHid, stable, nativeUsb]);
    assert.deepEqual(out, [stable]);
  });
  it("keeps an unstable report when no stable identity exists (never invents identity)", () => {
    assert.deepEqual(dedupeReportedDevices([nativeUsb]), [nativeUsb]);
  });
  it("never merges PC/SC readers or different models", () => {
    const other = { ...unstableHid, productId: "9999", transportId: "DevSrvsID:1" };
    const out = dedupeReportedDevices([stable, pcsc, other]);
    assert.deepEqual(out, [stable, pcsc, other]);
  });
  it("keeps two readers of the same model that both have stable serials", () => {
    const second = { ...stable, transportId: "hid://0416:8020:OTHERSERIAL" };
    assert.equal(dedupeReportedDevices([stable, second]).length, 2);
  });
});

describe("selectSupersededDeviceIds", () => {
  const rows = [
    { id: "a", ...unstableHid, isConnected: false },
    { id: "b", ...nativeUsb, isConnected: false },
    { id: "c", ...stable, isConnected: false },
    { id: "d", ...unstableHid, transportId: "DevSrvsID:2", isConnected: true },
    { id: "e", ...pcsc, isConnected: false },
  ];
  it("retires disconnected unstable rows once a stable row for the model is reported", () => {
    assert.deepEqual(selectSupersededDeviceIds(rows, [stable]).sort(), ["a", "b"]);
  });
  it("never removes connected rows, stable rows or PC/SC rows", () => {
    const ids = selectSupersededDeviceIds(rows, [stable]);
    for (const keep of ["c", "d", "e"]) assert.ok(!ids.includes(keep));
  });
  it("removes nothing when no stable identity is reported", () => {
    assert.deepEqual(selectSupersededDeviceIds(rows, [unstableHid]), []);
    assert.deepEqual(selectSupersededDeviceIds(rows, []), []);
  });
});
