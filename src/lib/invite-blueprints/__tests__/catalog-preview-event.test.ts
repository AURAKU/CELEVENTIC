import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCatalogPreviewEvent, getSampleEvent, getSampleInvitation } from "@/lib/invite-blueprints/sample-data";

describe("catalog preview identity", () => {
  it("uses the template sample instead of the shared wedding couple", () => {
    const shared = getSampleEvent("wedding");
    const emerald = getCatalogPreviewEvent("emerald-promise", "wedding");
    const court = getCatalogPreviewEvent("kente-court", "wedding");
    assert.equal(shared.title, "The Wedding of Ama & Kofi");
    assert.equal(emerald.title, "The Wedding of Maya & Gabriel");
    assert.equal(court.title, "The Wedding of Akua & Fiifi");
    assert.equal(getSampleInvitation("gilded-vows").name, "Elise & Nathan Gilded");
    assert.notEqual(emerald.hostName, shared.hostName);
  });
});
