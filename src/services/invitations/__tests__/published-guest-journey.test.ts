import { describe, it, before, after } from "node:test";
import type { Prisma } from "@prisma/client";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";

/**
 * Published guest journey for the eight catalogue templates.
 * Runs only against the database URL set before Prisma loads.
 * Does not email, charge, or touch a live customer invitation.
 */

process.env.CELEVENTIC_APP_ENV = "production";
process.env.NEXT_PUBLIC_APP_URL = "https://www.celeventic.com";
process.env.NEXTAUTH_URL = "https://www.celeventic.com";
process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";
delete process.env.RESEND_API_KEY;
delete process.env.SMTP_URL;
delete process.env.SENDGRID_API_KEY;

const TEMPLATES = [
  "arch-green",
  "floral-garden",
  "glass-acrylic",
  "kente-heritage-union",
  "passport-luxe",
  "gilded-vows",
  "emerald-promise",
  "kente-court",
] as const;

const WITHHELD_AUDIO = [
  "ama-dzikpo",
  "edwin-lordina",
  "luxury-piano-romance",
  "strings-garden",
  "african-drums-celebration",
];

const RUN = randomUUID().slice(0, 8);
const ROOT = path.resolve(import.meta.dirname, "../../../..");

type Prisma = (typeof import("../../../lib/prisma"))["prisma"];
let prisma: Prisma;
let organizerId: string;
const eventIds: string[] = [];

async function loadPrisma(): Promise<Prisma> {
  if (!prisma) ({ prisma } = await import("../../../lib/prisma"));
  return prisma;
}

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes("invite-journey"),
    "refusing to run without the isolated invite-journey database"
  );
  const db = await loadPrisma();
  const user = await db.user.create({
    data: { name: `Journey Host ${RUN}` },
  });
  organizerId = user.id;
});

after(async () => {
  const db = await loadPrisma();
  if (organizerId) {
    await db.notification.deleteMany({ where: { userId: organizerId } }).catch(() => {});
    await db.auditLog.deleteMany({ where: { userId: organizerId } }).catch(() => {});
    await db.event.deleteMany({ where: { organizerId } });
    await db.user.delete({ where: { id: organizerId } });
  }
  await db.$disconnect();
});

describe("published guest journey for the eight templates", () => {
  for (const slug of TEMPLATES) {
    it(`opens, RSVPs, seats, admits, uploads, and thanks for ${slug}`, async () => {
      const heroPath = path.join(ROOT, "public/demo-media", slug, "hero.jpg");
      assert.equal(existsSync(heroPath), true, `${slug} hero must stay on disk`);

      const { getDefaultDesignConfig } = await import("@/lib/invitation-templates");
      const { getCatalogTemplate } = await import("@/lib/invitation-mvp/catalogue");
      const { CATALOG_DEMO_MEDIA } = await import("@/lib/invitation/catalog-demo-media");
      const { catalogueOpeningIdentity } = await import("@/lib/experience/catalogue-opening-identity");
      const { invitationService } = await import("@/services/invitations/invitation.service");
      const { seatingService } = await import("@/services/seating/seating.service");
      const { ensureInvitationPass, admitByPass } = await import(
        "@/services/admission/guest-pass.service"
      );
      const { eventMemorySettingsService } = await import(
        "@/services/memory/event-memory-settings.service"
      );
      const { eventMemoryUploadService } = await import(
        "@/services/memory/event-memory-upload.service"
      );
      const { eventMemoryTokenService } = await import(
        "@/services/memory/event-memory-token.service"
      );
      const { thankYouService } = await import("@/services/thank-you/thank-you.service");
      const { qrRoutingService } = await import("@/services/qr/qr-routing.service");
      const { getAppUrlFromEnv } = await import("@/lib/app-url");

      const hero = CATALOG_DEMO_MEDIA[slug]?.hero;
      assert.equal(hero, `/demo-media/${slug}/hero.jpg`);
      const catalog = getCatalogTemplate(slug);
      assert.ok(catalog, slug);
      const design = getDefaultDesignConfig(slug);
      assert.equal(design.layout, catalog.layoutSlug);
      assert.equal(design.experience?.openingExperience, catalog.experienceOverrides?.openingExperience);
      if (catalog.themeId) assert.equal(design.themeId, catalog.themeId);
      if (catalog.blueprintId) assert.equal(design.blueprintId, catalog.blueprintId);
      const opening = catalogueOpeningIdentity(
        design.experience?.openingExperience ?? "",
        slug,
        design.layout
      );
      if (slug === "kente-court") assert.equal(opening, "kente-court");
      if (slug === "kente-heritage-union") assert.equal(opening, "kente-heritage");
      if (slug === "passport-luxe") assert.equal(opening, "passport");
      const packed = JSON.stringify(design);
      for (const withheld of WITHHELD_AUDIO) {
        assert.equal(packed.includes(withheld), false, `${slug} must not reuse ${withheld}`);
      }

      const db = await loadPrisma();
      const event = await db.event.create({
        data: {
          slug: `journey-${slug}-${RUN}`,
          title: `Journey ${slug} ${RUN}`,
          eventType: "WEDDING",
          hostName: `Host ${slug}`,
          startDate: new Date(Date.now() + 7 * 24 * 60 * 60_000),
          coverImageUrl: hero,
          status: "PUBLISHED",
          organizerId,
        },
      });
      eventIds.push(event.id);

      const uniqueLink = `journey-${slug}-${RUN}`;
      const invitation = await db.invitation.create({
        data: {
          eventId: event.id,
          name: `Journey ${slug}`,
          slug: `journey-invite-${slug}-${RUN}`,
          uniqueLink,
          status: "ACTIVE",
          designConfig: JSON.parse(
            JSON.stringify({
              ...design,
              catalogSlug: slug,
              media: [{ role: "cover", url: hero }],
            })
          ) as Prisma.InputJsonValue,
        },
      });

      const added = await invitationService.addGuest({
        eventId: event.id,
        invitationId: invitation.id,
        name: `Guest ${slug} ${RUN}`,
        acknowledgeDuplicates: true,
      });
      const rsvp = await invitationService.submitRsvp(
        added.guest.id,
        "ACCEPTED",
        "See you there"
      );
      assert.equal(rsvp.response, "ACCEPTED");
      const guestAfter = await db.guest.findUnique({ where: { id: added.guest.id } });
      assert.equal(guestAfter?.status, "ACCEPTED");
      assert.equal(guestAfter?.email, null);

      const plan = await seatingService.upsertPlan(event.id, "Reception", {
        tables: [{ id: "t1", label: "Table 4", capacity: 8, zone: "Garden" }],
        status: "published",
      });
      await seatingService.replaceAssignments(plan.id, event.id, [
        {
          guestId: added.guest.id,
          tableNumber: "Table 4",
          seatLabel: "2",
          zone: "Garden",
        },
      ]);
      const seat = await seatingService.lookupByGuestId(added.guest.id);
      assert.equal(seat?.assignment?.tableNumber, "Table 4");
      assert.equal(seat?.assignment?.seatLabel, "2");

      const issued = await ensureInvitationPass(invitation.id);
      assert.ok(issued?.token);
      const admitted = await admitByPass({
        eventId: event.id,
        token: issued!.token,
        quantity: 1,
        quantityConfirmed: true,
        scannerUserId: organizerId,
      });
      assert.equal(admitted.decision.resultingStatus, "ADMITTED");
      assert.equal(admitted.seating?.tableNumber, "Table 4");

      await eventMemorySettingsService.getOrCreate(event.id);
      const upload = await eventMemoryUploadService.createGuestUpload({
        eventId: event.id,
        guestId: added.guest.id,
        uploaderName: `Guest ${slug}`,
        mediaType: "image",
        mediaUrl: hero,
        consentGiven: true,
        caption: "From the celebration",
      });
      assert.equal(upload.mediaUrl, hero);
      assert.equal(upload.status === "APPROVED" || upload.status === "PENDING", true);

      const uploadToken = await eventMemoryTokenService.getOrCreateUploadToken(event.id);
      const thanks = await thankYouService.publish(event.id, organizerId);
      assert.equal(thanks.status, "PUBLISHED");
      assert.ok(thanks.shareToken);

      const origin = getAppUrlFromEnv();
      assert.equal(origin, "https://www.celeventic.com");
      const links = [
        qrRoutingService.inviteUrl(uniqueLink, guestAfter!.qrToken),
        qrRoutingService.admissionUrl(issued!.token),
        qrRoutingService.memoryUploadUrl(uploadToken.token),
        `${origin}/thank-you/${thanks.shareToken}`,
        `${origin}/seat/${guestAfter!.qrToken}`,
      ];
      for (const link of links) {
        assert.equal(link.startsWith("https://www.celeventic.com/"), true, link.split("?")[0]);
        assert.equal(/localhost|127\.0\.0\.1|:3025|:3000|:3099/.test(link), false);
      }

      const still = await db.invitation.findUnique({ where: { id: invitation.id } });
      assert.equal(still?.uniqueLink, uniqueLink);
      const saved = still?.designConfig as { catalogSlug?: string; media?: { url?: string }[] };
      assert.equal(saved.catalogSlug, slug);
      assert.equal(saved.media?.[0]?.url, hero);
    });
  }

  it("rejects a forged RSVP proof and accepts the real invitation link", async () => {
    const db = await loadPrisma();
    const { invitationService } = await import("@/services/invitations/invitation.service");
    const { POST } = await import("@/app/api/rsvp/route");
    const event = await db.event.create({
      data: {
        slug: `journey-rsvp-http-${RUN}`,
        title: `Journey RSVP ${RUN}`,
        eventType: "WEDDING",
        hostName: "Host RSVP",
        startDate: new Date(Date.now() + 7 * 24 * 60 * 60_000),
        status: "PUBLISHED",
        organizerId,
      },
    });
    const uniqueLink = `journey-rsvp-${RUN}`;
    const invitation = await db.invitation.create({
      data: {
        eventId: event.id,
        name: "Journey RSVP",
        slug: `journey-rsvp-invite-${RUN}`,
        uniqueLink,
        status: "ACTIVE",
      },
    });
    const added = await invitationService.addGuest({
      eventId: event.id,
      invitationId: invitation.id,
      name: `Guest RSVP ${RUN}`,
      acknowledgeDuplicates: true,
    });

    const forged = await POST(
      new Request("http://127.0.0.1/api/rsvp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "evil.example",
          "x-forwarded-host": "evil.example",
          "x-forwarded-proto": "http",
        },
        body: JSON.stringify({
          guestId: added.guest.id,
          uniqueLink: "not-this-invitation",
          response: "ACCEPTED",
        }),
      })
    );
    assert.equal(forged.status, 403);
    const forgedBody = await forged.json();
    assert.equal(forgedBody.code, "RSVP_PROOF_MISMATCH");
    assert.equal(JSON.stringify(forgedBody).includes("evil.example"), false);

    const accepted = await POST(
      new Request("http://127.0.0.1/api/rsvp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          guestId: added.guest.id,
          uniqueLink,
          response: "ACCEPTED",
          message: "One seat",
        }),
      })
    );
    assert.equal(accepted.status, 200);
    const body = await accepted.json();
    assert.equal(body.success, true);
    assert.equal(body.data.rsvp.response, "ACCEPTED");
    const guest = await db.guest.findUnique({ where: { id: added.guest.id } });
    assert.equal(guest?.status, "ACCEPTED");
    assert.equal(guest?.email, null);
  });
});
