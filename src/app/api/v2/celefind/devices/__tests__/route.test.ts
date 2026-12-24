import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

function read(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

describe("CeleFind device routes", () => {
  it("registers, lists, removes, and transfers only for the signed-in owner", () => {
    const route = read("../route.ts");
    const guard = read("../guard.ts");
    const remove = read("../remove/route.ts");
    const transfer = read("../transfer/route.ts");

    const list = route.slice(route.indexOf("export async function GET"));
    const post = route.slice(route.indexOf("export async function POST"));
    assert.ok(guard.indexOf("deviceActorId") > guard.indexOf("getSession"));
    assert.match(guard, /status: 401/);
    assert.ok(guard.indexOf("deviceRequestHasLocation") > guard.indexOf("getSession"));
    assert.equal(guard.includes("body.ownerUserId"), false);
    assert.equal(route.includes("parsed.body.ownerUserId"), false);
    assert.equal(route.includes("raw.ownerUserId"), false);
    assert.ok(list.indexOf("listCeleFindDevices") > list.indexOf("requireCeleFindDeviceOwner"));
    assert.ok(post.indexOf("readDeviceBody") > post.indexOf("requireCeleFindDeviceOwner"));
    assert.ok(post.indexOf("registerCeleFindDevice(") > post.indexOf("readDeviceBody"));
    assert.match(remove, /removeCeleFindDevice/);
    assert.match(remove, /requireCeleFindDeviceOwner/);
    assert.match(remove, /readDeviceBody/);
    assert.match(transfer, /transferCeleFindDevice/);
    assert.match(transfer, /confirm: parsed\.body\.confirm/);
    assert.equal(remove.includes("parsed.body.ownerUserId"), false);
    assert.equal(transfer.includes("parsed.body.ownerUserId"), false);

    const share = read("../share/route.ts");
    assert.match(share, /requireCeleFindDeviceOwner/);
    assert.match(share, /shareCeleFindDevice/);
    assert.match(share, /revokeCeleFindDeviceShare/);
    assert.equal(share.includes("parsed.body.ownerUserId"), false);
  });

  it("refuses sound, battery, proximity, geofence, and certified network routes without a repository", () => {
    const helper = read("../unavailable-route.ts");
    const routes: Array<[string, string]> = [
      ["../sound/route.ts", "sound"],
      ["../battery/route.ts", "battery"],
      ["../proximity/route.ts", "proximity"],
      ["../geofence/route.ts", "geofence"],
      ["../network/apple/route.ts", "apple"],
      ["../network/android/route.ts", "android"],
    ];
    assert.match(helper, /refuseCeleFindDeviceRequest/);
    assert.equal(helper.includes("createPrismaCeleFindDeviceRepository"), false);
    assert.equal(helper.includes("prisma"), false);
    for (const [path, request] of routes) {
      const source = read(path);
      assert.match(source, new RegExp(`unavailableDevicePost\\("${request}"\\)`));
      assert.equal(source.includes("prisma"), false);
      assert.equal(source.includes("createPrismaCeleFindDeviceRepository"), false);
    }
  });
});
