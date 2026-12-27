import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("offline gate package bounds", () => {
  it("caps guest passes and reports truncated when the pack may be incomplete", () => {
    const service = readFileSync(new URL("../offline-admission.service.ts", import.meta.url), "utf8");
    assert.match(service, /MAX_OFFLINE_PASSES\s*=\s*10_000/);
    assert.match(service, /take:\s*MAX_OFFLINE_PASSES/);
    assert.match(service, /truncated\s*=\s*passes\.length\s*>=\s*MAX_OFFLINE_PASSES/);
    assert.match(service, /truncated\??:\s*boolean/);
    assert.match(service, /truncated,/);

    const build = service.slice(
      service.indexOf("export async function buildOfflinePackage"),
      service.indexOf("export interface OfflineAdmissionRecord")
    );
    assert.match(build, /truncated/);
    assert.ok(build.indexOf("truncated") < build.indexOf("checksum"));
  });

  it("surfaces truncated packs in the offline gate pack UI", () => {
    const ui = readFileSync(
      new URL("../../../components/admission/offline-gate-pack.tsx", import.meta.url),
      "utf8"
    );
    assert.match(ui, /pkg\.truncated/);
    assert.match(ui, /qr_admission\.pack_incomplete/);
    assert.match(ui, /next\.truncated/);
    const copy = readFileSync(new URL("../../../lib/i18n/extra-translations.ts", import.meta.url), "utf8");
    assert.match(copy, /key: "pack_incomplete", enValue: "Pack may be incomplete"/);
  });
});
