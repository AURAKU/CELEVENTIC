import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildVisiblePalmDescriptor } from "@/lib/celepalm/camera-descriptor";
import type { CelePalmFrameSample } from "@/lib/celepalm/camera-quality";
import {
  createMemoryCameraCredentialStore,
  readCredentialDescriptors,
  revokeAllCameraCredentialsForUser,
  upsertCameraCredential,
} from "@/lib/celepalm/camera-credential-store";

function frame(): CelePalmFrameSample {
  const width = 24;
  const height = 32;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 140;
    data[i + 1] = 140;
    data[i + 2] = 140;
    data[i + 3] = 255;
  }
  return { width, height, data };
}

describe("CelePalm camera credential store", () => {
  it("encrypts descriptors at rest and revokes per user", () => {
    const store = createMemoryCameraCredentialStore();
    const desc = buildVisiblePalmDescriptor({ frame: frame(), palmSide: "LEFT" });
    const row = upsertCameraCredential({
      store,
      userId: "user-a",
      palmSide: "LEFT",
      descriptors: [desc],
    });
    const raw = store.read()[0]?.encryptedPayload ?? "";
    assert.equal(raw.includes("histogram"), false);
    const decoded = readCredentialDescriptors(row);
    assert.equal(decoded.samples[0]?.palmSide, "LEFT");
    assert.equal(revokeAllCameraCredentialsForUser(store, "user-a"), 1);
    assert.equal(store.read().filter((r) => !r.revokedAt).length, 0);
  });
});