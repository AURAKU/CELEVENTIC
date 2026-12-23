/**
 * Catalogue publication bypass checks on a disposable sqlite database.
 * Creates its own reviewer user; does not depend on dev.db seed rows.
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { CataloguePublicationBlockedError } from "@/lib/invitation/publication-gate";
import {
  catalogueRevisionFingerprint,
  recordCatalogueRevisionApproval,
} from "@/lib/invitation/catalogue-revision";
import { invitationAdminService } from "@/services/admin/invitation-admin.service";

const stamp = Date.now().toString(36);
const draftSlug = `bypass-draft-${stamp}`;
const copiedSlugPrefix = `${draftSlug}-copy`;
const reviewerEmail = `bypass-reviewer-${stamp}@example.test`;

describe("catalogue publication bypasses", () => {
  after(async () => {
    await prisma.invitationCatalogTemplate.deleteMany({
      where: { slug: { startsWith: draftSlug } },
    });
    await prisma.user.deleteMany({ where: { email: reviewerEmail } });
    await prisma.$disconnect();
  });

  it("refuses a direct upsert that would publish an unreviewed slug", async () => {
    const before = await prisma.invitationCatalogTemplate.count({ where: { slug: "unreviewed-direct-slug" } });
    await assert.rejects(
      () =>
        invitationAdminService.upsertCatalogTemplate({
          slug: "unreviewed-direct-slug",
          name: "Unreviewed direct",
          category: "Wedding",
          style: "Luxury",
          layoutSlug: "classic-gold",
          isActive: true,
          humanReviewConfirmed: false,
        }),
      (error: unknown) => error instanceof CataloguePublicationBlockedError
    );
    const after = await prisma.invitationCatalogTemplate.count({ where: { slug: "unreviewed-direct-slug" } });
    assert.equal(after, before);
  });

  it("refuses a reviewed confirmation when the automated gate still fails", async () => {
    await assert.rejects(
      () =>
        invitationAdminService.upsertCatalogTemplate({
          slug: "unreviewed-confirmed-slug",
          name: "Confirmed but blocked",
          category: "Wedding",
          style: "Luxury",
          layoutSlug: "classic-gold",
          isActive: true,
          humanReviewConfirmed: true,
        }),
      (error: unknown) => error instanceof CataloguePublicationBlockedError
    );
  });

  it("keeps a changed thumbnail off a previously approved code revision", async () => {
    const existing = await prisma.invitationCatalogTemplate.findUnique({ where: { slug: "classic-gold" } });
    const previousImage = existing?.previewImageUrl ?? null;
    await assert.rejects(
      () =>
        invitationAdminService.upsertCatalogTemplate({
          slug: "classic-gold",
          name: existing?.name ?? "Classic Gold",
          category: existing?.category ?? "Wedding",
          style: existing?.style ?? "Luxury",
          layoutSlug: existing?.layoutSlug ?? "classic-gold",
          previewImageUrl: "/bypass/new-thumbnail.png",
          isActive: true,
          humanReviewConfirmed: false,
        }),
      (error: unknown) => error instanceof CataloguePublicationBlockedError
    );
    const reread = await prisma.invitationCatalogTemplate.findUnique({ where: { slug: "classic-gold" } });
    assert.equal(reread?.previewImageUrl ?? null, previousImage);
  });

  it("allows a draft edit and keeps the duplicate inactive", async () => {
    const draft = await invitationAdminService.upsertCatalogTemplate({
      slug: draftSlug,
      name: "Bypass draft",
      category: "Wedding",
      style: "Luxury",
      layoutSlug: "classic-gold",
      previewImageUrl: "/bypass/draft-thumbnail.png",
      isActive: false,
    });
    assert.equal(draft.isActive, false);
    const reviewer = await prisma.user.create({
      data: { name: `Bypass reviewer ${stamp}`, email: reviewerEmail },
      select: { id: true },
    });
    const copy = await invitationAdminService.duplicateCatalogTemplate(draft.id, reviewer.id);
    assert.equal(copy.isActive, false);
    assert.equal(copy.slug.startsWith(copiedSlugPrefix), true);
    await assert.rejects(
      () =>
        invitationAdminService.restoreCatalogTemplate(copy.id, reviewer.id, false),
      (error: unknown) => error instanceof CataloguePublicationBlockedError
    );
    const restored = await prisma.invitationCatalogTemplate.findUnique({ where: { id: copy.id } });
    assert.equal(restored?.isActive, false);
  });

  it("does not let a stale approval publish a different thumbnail", async () => {
    const approved = catalogueRevisionFingerprint({
      slug: draftSlug,
      layoutSlug: "classic-gold",
      previewImageUrl: "/bypass/draft-thumbnail.png",
    });
    recordCatalogueRevisionApproval(draftSlug, approved);
    await assert.rejects(
      () =>
        invitationAdminService.upsertCatalogTemplate({
          slug: draftSlug,
          name: "Bypass draft",
          category: "Wedding",
          style: "Luxury",
          layoutSlug: "classic-gold",
          previewImageUrl: "/bypass/other-thumbnail.png",
          isActive: true,
          humanReviewConfirmed: false,
        }),
      (error: unknown) => error instanceof CataloguePublicationBlockedError
    );
    const row = await prisma.invitationCatalogTemplate.findUnique({ where: { slug: draftSlug } });
    assert.equal(row?.isActive, false);
    assert.equal(row?.previewImageUrl, "/bypass/draft-thumbnail.png");
  });
});
