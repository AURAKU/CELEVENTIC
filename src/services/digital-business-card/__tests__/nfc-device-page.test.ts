import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { nfcDeviceListWindow } from "../nfc-device.service";

describe("CeleYou NFC card page", () => {
  it("keeps an empty desk on the first page", () => {
    const window = nfcDeviceListWindow(4, 20, 0);
    assert.equal(window.page, 1);
    assert.equal(window.pages, 1);
    assert.equal(window.skip, 0);
  });

  it("clamps a page past the end", () => {
    const window = nfcDeviceListWindow(9, 20, 21);
    assert.equal(window.pages, 2);
    assert.equal(window.page, 2);
    assert.equal(window.skip, 20);
  });

  it("pages the desk and still resolves the current card outside that page", () => {
    const source = readFileSync(new URL("../nfc-device.service.ts", import.meta.url), "utf8");
    const list = source.slice(
      source.indexOf("export async function listNfcDevicesForCard"),
      source.indexOf("export async function listNfcDevicesForUser")
    );
    assert.match(list, /smartCardNfcDevice\.count/);
    assert.match(list, /findCurrentNfcDevice/);
    assert.match(list, /take: window\.limit/);
    assert.equal(list.includes("findMany({\n    where: { cardId: card.id },\n    orderBy: [{ status: \"asc\" }, { createdAt: \"desc\" }],\n  })"), false);
  });
});
