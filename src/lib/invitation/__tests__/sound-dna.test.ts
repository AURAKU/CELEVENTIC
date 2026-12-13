import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CATALOG_MUSIC_IDENTITY } from "@/lib/invitation/catalog-music-identity";
import {
  catalogueSoundAssignments,
  sharedCatalogueRecordings,
} from "@/lib/invitation/sound-dna";
import {
  allowNewCatalogueActivation,
  CataloguePublicationBlockedError,
  evaluateCataloguePublication,
} from "@/lib/invitation/publication-gate";
import { invitationAdminService } from "@/services/admin/invitation-admin.service";
import {
  assertPublicCatalogueRevision,
  catalogueRevisionFingerprint,
  publicActivationDecision,
  recordCatalogueRevisionApproval,
} from "@/lib/invitation/catalogue-revision";
import { assessThumbnailFidelity } from "@/lib/invitation/thumbnail-fidelity";
import { buildLivePreviewProps } from "@/lib/invitation-mvp/demo-preview-data";
import { buildInvitationCatalogueAudit } from "@/lib/invitation/catalogue-audit";
import { getDefaultDesignConfig } from "@/lib/invitation-templates";
import { enrichDesignWithExperienceDNA } from "@/lib/experience/experience-engine-v2";
import { resolveInvitationMusic } from "@/lib/music/resolve-invitation-music";
import { canonicalBundledMusicFile } from "@/lib/invitation/catalog-music-identity";

describe("catalogue sound DNA", () => {
  it("gives each recording to one catalogue default", () => {
    const owners = catalogueSoundAssignments().filter((row) => row.status === "owner");
    const keys = owners.map((row) => row.recordingKey);
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(sharedCatalogueRecordings().length > 0);
  });

  it("does not play a withheld recording on a second template", () => {
    const withheld = catalogueSoundAssignments().find((row) => row.status === "withheld");
    assert.ok(withheld);
    const design = enrichDesignWithExperienceDNA(
      getDefaultDesignConfig(withheld.slug) ?? getDefaultDesignConfig("classic-gold")
    );
    const resolved = resolveInvitationMusic({ design, catalogSlug: withheld.slug });
    assert.equal(resolved.hasMusic, false);
    const ownerDesign = enrichDesignWithExperienceDNA(
      getDefaultDesignConfig(withheld.ownerSlug) ?? getDefaultDesignConfig("classic-gold")
    );
    const owner = resolveInvitationMusic({ design: ownerDesign, catalogSlug: withheld.ownerSlug });
    assert.equal(owner.hasMusic, true);
    assert.equal(canonicalBundledMusicFile(owner.musicSelection?.url ?? ""), withheld.recordingKey);
  });

  it("keeps an organizer-selected track even when the catalogue default is silent", () => {
    const withheld = catalogueSoundAssignments().find((row) => row.status === "withheld");
    assert.ok(withheld);
    const resolved = resolveInvitationMusic({
      catalogSlug: withheld.slug,
      legacyMusicUrl: "/music/organizer-choice.mp3",
      design: getDefaultDesignConfig(withheld.slug),
    });
    assert.equal(resolved.musicSelection?.url, "/music/organizer-choice.mp3");
  });

  it("does not mark signature quality from metadata alone", () => {
    const rows = buildInvitationCatalogueAudit();
    assert.ok(rows.length > 10);
    assert.equal(rows.some((row) => row.flags.includes("signature-quality")), false);
    assert.ok(rows.some((row) => row.flags.includes("requires-functional-improvements")));
    assert.equal(rows.every((row) => row.thumbnailPublished === false), true);
    assert.equal(rows.every((row) => row.motionPreviewPublished === false), true);
    assert.equal(rows.every((row) => row.measuredPalette === null), true);
    assert.equal(rows.every((row) => row.provenance === "none"), true);
    assert.equal(rows.every((row) => row.codeRevisionApproved), true);
  });

  it("requires human review and does not claim automated fidelity", () => {
    const gate = evaluateCataloguePublication("classic-gold");
    assert.equal(gate.automatedFidelityGuarantee, false);
    assert.equal(gate.automatedOriginalityGuarantee, false);
    assert.ok(gate.reviewRequired.length > 0);
  });

  it("leaves an existing catalogue slug editable and blocks an unknown slug", async () => {
    assert.equal(allowNewCatalogueActivation("classic-gold", false).ok, true);
    const unknown = allowNewCatalogueActivation("unreviewed-new-template", false);
    assert.equal(unknown.ok, false);
    assert.ok(unknown.blockers.length > 0);
    await assert.rejects(
      () => invitationAdminService.restoreCatalogTemplate("catalog:unreviewed-new-template", "admin", false),
      (error: unknown) => error instanceof CataloguePublicationBlockedError && error.blockers.length > 0
    );
    const baseline = catalogueRevisionFingerprint({ slug: "classic-gold" });
    assert.equal(publicActivationDecision("classic-gold", baseline, false).ok, true);
    const thumbnail = catalogueRevisionFingerprint({ slug: "classic-gold", previewImageUrl: "/new-signature.png" });
    assert.equal(publicActivationDecision("classic-gold", thumbnail, false).ok, false);
    const soundtrack = catalogueRevisionFingerprint({ slug: "classic-gold", defaultMusicTrackId: "track_other" });
    assert.notEqual(soundtrack, baseline);
    assert.equal(publicActivationDecision("classic-gold", soundtrack, false).ok, false);
    const approved = catalogueRevisionFingerprint({ slug: "reviewed-once", previewImageUrl: "/a.png" });
    recordCatalogueRevisionApproval("reviewed-once", approved);
    const stale = catalogueRevisionFingerprint({ slug: "reviewed-once", previewImageUrl: "/b.png" });
    assert.equal(publicActivationDecision("reviewed-once", approved, false).ok, true);
    assert.equal(publicActivationDecision("reviewed-once", stale, false).ok, false);
    assert.throws(
      () => assertPublicCatalogueRevision("catalog-copy", { slug: "catalog-copy", previewImageUrl: "/copied.png" }, false),
      (error: unknown) => error instanceof CataloguePublicationBlockedError
    );
  });

  it("does not borrow another template's demo music when the catalogue default is silent", () => {
    const withheld = catalogueSoundAssignments().find((row) => row.status === "withheld");
    assert.ok(withheld);
    const preview = buildLivePreviewProps(withheld.slug, "Wedding", { catalogSlug: withheld.slug });
    assert.equal(preview.musicSelection, null);
  });

  it("reports thumbnail fidelity without claiming a pixel match", () => {
    const report = assessThumbnailFidelity("classic-gold");
    assert.equal(report.automatedFidelityGuarantee, false);
    assert.equal(typeof report.openingRegistered, "boolean");
  });

  it("still records a funeral category on memorial catalogue rows", () => {
    const funeral = Object.entries(CATALOG_MUSIC_IDENTITY).filter(([, profile]) => profile.category === "funeral");
    assert.ok(funeral.length >= 10);
  });
});
