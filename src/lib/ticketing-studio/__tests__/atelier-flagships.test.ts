import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ATELIER_TEMPLATES } from "@/lib/ticketing-studio/catalog/atelier";
import { listPremiumTemplates, queryPremiumTemplates } from "@/lib/ticketing-studio/catalog";
import { ATELIER_CLASS_FAMILIES, classFamilyFor, resolveClassTreatment } from "@/lib/ticketing-studio/class-families";
import { ATELIER_CREATIVE_DNA, creativeDnaFor, listCreativeDna } from "@/lib/ticketing-studio/creative-dna";
import { createTicketSnapshot } from "@/lib/ticketing-studio/model";

describe("atelier flagship creative pass", () => {
  it("registers twelve distinct published flagships with seed artwork", () => {
    assert.equal(ATELIER_TEMPLATES.length, 12);
    assert.equal(new Set(ATELIER_TEMPLATES.map((item) => item.style)).size, 12);
    assert.equal(new Set(ATELIER_TEMPLATES.map((item) => item.tokens.background)).size >= 8, true);
    for (const template of ATELIER_TEMPLATES) {
      assert.equal(template.collectionId, "atelier");
      assert.equal(template.publication, "published");
      const snapshot = createTicketSnapshot(template.id, "portrait");
      const artwork = snapshot.schema.blocks.find((block) => block.key === "artwork");
      assert.ok(artwork?.content?.includes("images.unsplash.com"), `${template.id} missing seed artwork`);
      assert.ok(snapshot.schema.blocks.some((block) => block.type === "qr" && block.locked));
      for (const format of ["portrait", "landscape", "compact"] as const) {
        const formatted = createTicketSnapshot(template.id, format);
        const ids = formatted.schema.blocks.map((block) => block.id);
        assert.equal(new Set(ids).size, ids.length, `${template.id} ${format} duplicate ids`);
      }
    }
    assert.equal(queryPremiumTemplates({ collectionId: "atelier", limit: 12 }).total, 12);
    assert.equal(listPremiumTemplates().filter((item) => item.collectionId === "atelier").length, 12);
  });

  it("keeps atelier seed photography URLs reachable (Unsplash License)", async () => {
    const urls = new Set<string>();
    for (const template of ATELIER_TEMPLATES) {
      for (const format of ["portrait", "landscape", "compact"] as const) {
        const snapshot = createTicketSnapshot(template.id, format);
        for (const block of snapshot.schema.blocks) {
          if (block.type === "image" && block.content?.includes("images.unsplash.com")) {
            urls.add(block.content);
          }
        }
      }
    }
    assert.ok(urls.size >= 12);
    for (const url of urls) {
      const response = await fetch(url, {
        method: "HEAD",
        redirect: "follow",
        headers: { "User-Agent": "CeleventicSeedAudit/1.0" },
      });
      assert.equal(response.status, 200, `seed artwork unreachable: ${url}`);
    }
  });

  it("keeps creative DNA and class families aligned to flagships", () => {
    assert.equal(ATELIER_CREATIVE_DNA.length, 12);
    assert.equal(ATELIER_CLASS_FAMILIES.length, 12);
    for (const template of ATELIER_TEMPLATES) {
      const dna = creativeDnaFor(template.id);
      assert.ok(dna, template.id);
      assert.equal(dna?.reviewStatus, "pending-founder-approval");
      assert.ok((dna?.qualityTarget ?? 0) >= 90);
      assert.ok(dna?.assetLicensing);
      const family = classFamilyFor(template.id);
      assert.ok(family);
      assert.ok(family!.variations.length >= 8);
      assert.ok(resolveClassTreatment(template.id, "VIP")?.key === "vip");
    }
    assert.equal(listCreativeDna("pending-founder-approval").length, 12);
    assert.equal(listCreativeDna("approved").length, 0);
  });
});
