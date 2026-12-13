import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

/**
 * Synthetic catalogue journeys only. Refuses any database path that is not the
 * isolated browser file. Does not email or charge.
 */

const ALL_SLUGS = [
  "arch-green",
  "floral-garden",
  "glass-acrylic",
  "kente-heritage-union",
  "passport-luxe",
  "gilded-vows",
  "emerald-promise",
  "kente-court",
] as const;
const requested = (process.env.SEED_SLUGS ?? "")
  .split(",")
  .map((slug) => slug.trim())
  .filter(Boolean);
const SLUGS = requested.length
  ? ALL_SLUGS.filter((slug) => requested.includes(slug))
  : ALL_SLUGS;
if (requested.length && SLUGS.length !== requested.length) {
  throw new Error("unknown SEED_SLUGS");
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  if (!databaseUrl.includes("/tmp/browser-invite.db")) {
    throw new Error("refusing to seed without /tmp/browser-invite.db");
  }
  process.env.CELEVENTIC_APP_ENV = "production";
  process.env.NEXT_PUBLIC_APP_URL = "https://www.celeventic.com";
  process.env.NEXTAUTH_URL = "http://127.0.0.1:3107";
  process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";
  delete process.env.RESEND_API_KEY;

  const prisma = new PrismaClient();
  const run = randomUUID().slice(0, 8);
  const password = "browser-accept-horse";
  const email = `browser-accept-${run}@example.test`;
  const passwordHash = await bcrypt.hash(password, 12);
  const organizer = await prisma.user.create({
    data: { name: `Browser Host ${run}`, email, status: "ACTIVE", passwordHash },
  });

  const { getDefaultDesignConfig } = await import("@/lib/invitation-templates");
  const { CATALOG_DEMO_IDENTITIES } = await import("@/lib/invitation-mvp/catalog-public-copy");
  const { CATALOG_DEMO_MEDIA } = await import("@/lib/invitation/catalog-demo-media");
  const { invitationService } = await import("@/services/invitations/invitation.service");
  const { seatingService } = await import("@/services/seating/seating.service");
  const { ensureInvitationPass } = await import("@/services/admission/guest-pass.service");
  const { eventMemorySettingsService } = await import("@/services/memory/event-memory-settings.service");
  const { eventMemoryTokenService } = await import("@/services/memory/event-memory-token.service");
  const { thankYouService } = await import("@/services/thank-you/thank-you.service");

  const templates = [];
  for (const slug of SLUGS) {
    const identity = CATALOG_DEMO_IDENTITIES[slug];
    const hero = CATALOG_DEMO_MEDIA[slug]?.hero;
    if (!identity || hero !== `/demo-media/${slug}/hero.jpg`) {
      throw new Error(`missing catalogue identity for ${slug}`);
    }
    const design = getDefaultDesignConfig(slug);
    const guestName = identity.hostName.split(" & ")[0];
    const event = await prisma.event.create({
      data: {
        slug: `browser-${slug}-${run}`,
        title: identity.title,
        eventType: "WEDDING",
        hostName: identity.hostName,
        venueName: identity.venueName,
        // Door staff cannot admit before the gate opens (event start minus the
        // 12-hour lead). Keep this celebration inside that open window.
        startDate: new Date(Date.now() + 2 * 60 * 60_000),
        coverImageUrl: hero,
        status: "PUBLISHED",
        organizerId: organizer.id,
      },
    });
    const uniqueLink = `browser-${slug}-${run}`;
    const invitation = await prisma.invitation.create({
      data: {
        eventId: event.id,
        name: guestName,
        slug: `browser-invite-${slug}-${run}`,
        uniqueLink,
        status: "ACTIVE",
        designConfig: {
          ...design,
          catalogSlug: slug,
          media: [{ role: "cover", url: hero }],
        },
      },
    });
    const added = await invitationService.addGuest({
      eventId: event.id,
      invitationId: invitation.id,
      name: guestName,
      acknowledgeDuplicates: true,
    });
    const plan = await seatingService.upsertPlan(event.id, "Reception", {
      tables: [{ id: "t1", label: "Table 4", capacity: 8, zone: "Garden" }],
      status: "published",
      settings: { revealMode: "immediate" },
    });
    await seatingService.replaceAssignments(plan.id, event.id, [
      { guestId: added.guest.id, tableNumber: "Table 4", seatLabel: "2", zone: "Garden" },
    ]);
    const pass = await ensureInvitationPass(invitation.id);
    await eventMemorySettingsService.getOrCreate(event.id);
    const upload = await eventMemoryTokenService.getOrCreateUploadToken(event.id);
    const thanks = await thankYouService.publish(event.id, organizer.id);
    templates.push({
      slug,
      title: identity.title,
      hostName: identity.hostName,
      guestName,
      hero,
      eventId: event.id,
      invitePath: `/invite/${uniqueLink}`,
      seatPath: `/seat/${added.qrToken}`,
      passToken: pass?.token ?? "",
      uploadPath: `/memory-upload/${upload.token}`,
      thankYouPath: `/thank-you/${thanks.shareToken}`,
    });
  }

  const manifest = {
    run,
    email,
    password,
    organizerId: organizer.id,
    templates,
  };
  const manifestPath = process.env.SEED_MANIFEST ?? "/tmp/browser-invite-manifest.json";
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), { mode: 0o600 });
  console.log(`seeded ${templates.length} templates run=${run}`);
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
