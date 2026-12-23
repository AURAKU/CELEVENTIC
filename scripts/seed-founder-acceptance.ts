/**
 * Isolated founder-acceptance seed for prisma/integration-test.db only.
 *
 * Never touches prisma/production.db or live Hostinger data.
 *
 *   CELEVENTIC_FOUNDER_ACCEPTANCE_SEED=1 \
 *   DATABASE_URL="file:./prisma/integration-test.db" \
 *   npx tsx scripts/seed-founder-acceptance.ts
 *
 * Credentials are written only to /tmp/cele-founder-acceptance-accounts.md (mode 600).
 */
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient, UserRole, UserStatus, EventType, EventStatus, PricingType } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { ensurePlatformAccounts } from "../src/lib/auth/ensure-platform-accounts";

const ACCOUNTS_OUT = "/tmp/cele-founder-acceptance-accounts.md";

/** Refuse production / Hostinger / ambiguous live DB URLs. */
const FORBIDDEN_DB = [
  /production\.db/i,
  /hostinger/i,
  /prod\.db/i,
  /celeventic-production/i,
  /www\.celeventic\.com/i,
];

function generateLabPassword(): string {
  // 18 bytes → ~24 url-safe chars; never logged except into ACCOUNTS_OUT (mode 600).
  return randomBytes(18).toString("base64url");
}

type SeedAccount = {
  key: string;
  email: string;
  name: string;
  role: UserRole;
  accountType?: "ORGANIZER" | "EVENT_OWNER" | "VENDOR" | "ORGANIZATION";
  label: string;
};

const ACCOUNTS: SeedAccount[] = [
  { key: "customer_a", email: "accept.customer.a@celeventic.test", name: "Ama Customer", role: UserRole.GUEST, accountType: "ORGANIZER", label: "Ordinary customer A" },
  { key: "customer_b", email: "accept.customer.b@celeventic.test", name: "Kojo Customer", role: UserRole.GUEST, accountType: "ORGANIZER", label: "Ordinary customer B" },
  { key: "organizer", email: "accept.organizer@celeventic.test", name: "Efua Organizer", role: UserRole.ORGANIZER, accountType: "EVENT_OWNER", label: "Event organizer" },
  { key: "admin", email: "accept.admin@celeventic.test", name: "Acceptance Admin", role: UserRole.ADMIN, label: "Administrator" },
  { key: "admission", email: "accept.admission@celeventic.test", name: "Kwesi Gate Officer", role: UserRole.STAFF, accountType: "ORGANIZER", label: "Admission officer" },
  { key: "business", email: "accept.business@celeventic.test", name: "Nana Business Owner", role: UserRole.VENDOR, accountType: "VENDOR", label: "Business owner" },
  { key: "vendor", email: "accept.vendor@celeventic.test", name: "Akosua Vendor", role: UserRole.VENDOR, accountType: "VENDOR", label: "Vendor" },
  { key: "venue", email: "accept.venue@celeventic.test", name: "Yaw Venue Owner", role: UserRole.VENUE_OWNER, accountType: "VENDOR", label: "Venue owner" },
  { key: "template", email: "accept.templates@celeventic.test", name: "Adwoa Template Creator", role: UserRole.ORGANIZER, accountType: "ORGANIZER", label: "Template creator" },
];

function refuseIfProductionLike(url: string) {
  if (!url) throw new Error("DATABASE_URL missing");
  for (const re of FORBIDDEN_DB) {
    if (re.test(url)) throw new Error("Refusing seed: DATABASE_URL looks production-like");
  }
  if (url.includes("file:")) {
    const resolved = path.resolve(url.replace(/^file:(\/\/)?/, "").replace(/^\.\//, ""));
    if (resolved.endsWith("production.db") || resolved.includes(`${path.sep}celeventic-production${path.sep}`)) {
      throw new Error("Refusing seed: production.db path");
    }
    if (!resolved.endsWith("integration-test.db") && !resolved.startsWith("/tmp/")) {
      throw new Error("Refusing seed: lab seed requires integration-test.db or a /tmp/*.db file");
    }
  } else if (!/^(file:)/i.test(url)) {
    // Non-file URLs (postgres, etc.) are refused for this founder lab seed.
    throw new Error("Refusing seed: founder acceptance seed is SQLite lab-only");
  }
}

function slugify(input: string) {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

async function upsertUser(prisma: PrismaClient, account: SeedAccount, passwordHash: string) {
  return prisma.user.upsert({
    where: { email: account.email },
    create: {
      email: account.email,
      name: account.name,
      passwordHash,
      role: account.role,
      accountType: account.accountType,
      status: UserStatus.ACTIVE,
      isVerified: true,
      emailVerified: new Date(),
      onboardingCompletedAt: new Date(),
      acceptedTermsVersion: "acceptance-v1",
      acceptedPrivacyVersion: "acceptance-v1",
    },
    update: {
      name: account.name,
      passwordHash,
      role: account.role,
      accountType: account.accountType,
      status: UserStatus.ACTIVE,
      isVerified: true,
      emailVerified: new Date(),
      onboardingCompletedAt: new Date(),
    },
  });
}

async function ensureEvent(
  prisma: PrismaClient,
  organizerId: string,
  opts: {
    slug: string;
    title: string;
    eventType: EventType;
    hostName: string;
    venueName: string;
    pricingType?: PricingType;
    isPublic?: boolean;
  }
) {
  return prisma.event.upsert({
    where: { slug: opts.slug },
    create: {
      slug: opts.slug,
      title: opts.title,
      eventType: opts.eventType,
      hostName: opts.hostName,
      startDate: new Date("2027-06-15T15:00:00.000Z"),
      endDate: new Date("2027-06-15T23:00:00.000Z"),
      venueName: opts.venueName,
      city: "Accra",
      region: "Greater Accra",
      country: "GH",
      pricingType: opts.pricingType ?? PricingType.FREE,
      status: EventStatus.PUBLISHED,
      isPublic: opts.isPublic ?? true,
      organizerId,
      description: `${opts.title} — founder acceptance sample (sandbox only).`,
    },
    update: {
      title: opts.title,
      status: EventStatus.PUBLISHED,
      isPublic: opts.isPublic ?? true,
      organizerId,
    },
  });
}

async function ensureInvitation(
  prisma: PrismaClient,
  eventId: string,
  opts: { slug: string; name: string; message: string }
) {
  const existing = await prisma.invitation.findUnique({ where: { slug: opts.slug } });
  if (existing) {
    return prisma.invitation.update({
      where: { id: existing.id },
      data: { name: opts.name, message: opts.message, status: "ACTIVE", eventId },
    });
  }
  return prisma.invitation.create({
    data: {
      eventId,
      name: opts.name,
      slug: opts.slug,
      uniqueLink: opts.slug,
      message: opts.message,
      status: "ACTIVE",
    },
  });
}

async function main() {
  if (process.env.CELEVENTIC_FOUNDER_ACCEPTANCE_SEED !== "1") {
    console.error("Refusing: set CELEVENTIC_FOUNDER_ACCEPTANCE_SEED=1");
    process.exit(1);
  }

  const url = process.env.DATABASE_URL || "";
  refuseIfProductionLike(url);

  const prisma = new PrismaClient();
  const credentialLines: string[] = [];
  const passwordByEmail = new Map<string, string>();

  try {
    // Ensure platform role rows exist, but do NOT force-reset or print their passwords.
    delete process.env.FORCE_RESET_ADMIN_PASSWORD;
    await ensurePlatformAccounts(prisma);
    credentialLines.push(
      "- platform accounts (admin/organizer/vendor @celeventic.com): present; passwords are not written by this seed"
    );

    const users: Record<string, { id: string; email: string }> = {};
    for (const account of ACCOUNTS) {
      const password = generateLabPassword();
      passwordByEmail.set(account.email, password);
      const passwordHash = await hashPassword(password);
      const user = await upsertUser(prisma, account, passwordHash);
      users[account.key] = { id: user.id, email: account.email };
      credentialLines.push(`- ${account.label}: ${account.email} / ${password} (role ${account.role})`);
    }

    const organizerId = users.organizer.id;

    const wedding = await ensureEvent(prisma, organizerId, {
      slug: "accept-wedding-ama-kofi",
      title: "Ama & Kofi Wedding",
      eventType: EventType.WEDDING,
      hostName: "Ama and Kofi",
      venueName: "Labadi Beach Gardens",
    });
    const funeral = await ensureEvent(prisma, organizerId, {
      slug: "accept-funeral-nana-yaa",
      title: "Celebration of Life — Nana Yaa",
      eventType: EventType.FUNERAL,
      hostName: "Family of Nana Yaa",
      venueName: "Kaneshie Methodist Church",
    });
    const concert = await ensureEvent(prisma, organizerId, {
      slug: "accept-concert-highlife-night",
      title: "Highlife Night Accra",
      eventType: EventType.CONCERT,
      hostName: "Celeventic Live",
      venueName: "National Theatre",
      pricingType: PricingType.PAID,
    });
    const conference = await ensureEvent(prisma, organizerId, {
      slug: "accept-conference-builders",
      title: "Builders Summit 2027",
      eventType: EventType.CONFERENCE,
      hostName: "Builders GH",
      venueName: "Kempinski Accra",
      pricingType: PricingType.PAID,
    });
    const sports = await ensureEvent(prisma, organizerId, {
      slug: "accept-sports-charity-match",
      title: "Charity Football Match",
      eventType: EventType.CUSTOM,
      hostName: "Accra Stars FC",
      venueName: "Accra Sports Stadium",
      pricingType: PricingType.PAID,
    });
    const cinema = await ensureEvent(prisma, organizerId, {
      slug: "accept-cinema-premiere",
      title: "Cinema Premiere Night",
      eventType: EventType.PRIVATE_EVENT,
      hostName: "Silver Screen GH",
      venueName: "Silverbird Accra Mall",
      pricingType: PricingType.PAID,
    });

    const weddingInvite = await ensureInvitation(prisma, wedding.id, {
      slug: "accept-invite-wedding",
      name: "Wedding invitation",
      message: "Join Ama & Kofi for their wedding celebration.",
    });
    const funeralInvite = await ensureInvitation(prisma, funeral.id, {
      slug: "accept-invite-funeral",
      name: "Memorial invitation",
      message: "Join the family to celebrate Nana Yaa.",
    });

    const guestDefs = [
      { eventId: wedding.id, invitationId: weddingInvite.id, name: "Guest Aba", email: "accept.guest.aba@celeventic.test", qr: "accept-qr-wedding-aba" },
      { eventId: funeral.id, invitationId: funeralInvite.id, name: "Guest Mensah", email: "accept.guest.mensah@celeventic.test", qr: "accept-qr-funeral-mensah" },
    ];
    for (const g of guestDefs) {
      const existing = await prisma.guest.findFirst({ where: { qrToken: g.qr } });
      if (existing) {
        await prisma.guest.update({
          where: { id: existing.id },
          data: { name: g.name, email: g.email, invitationId: g.invitationId, eventId: g.eventId, status: "INVITED" },
        });
      } else {
        await prisma.guest.create({
          data: {
            eventId: g.eventId,
            invitationId: g.invitationId,
            name: g.name,
            email: g.email,
            qrToken: g.qr,
            status: "INVITED",
            plusOnes: 1,
          },
        });
      }
      await prisma.qrCode.upsert({
        where: { token: g.qr },
        create: { eventId: g.eventId, token: g.qr, type: "guest_admission" },
        update: { eventId: g.eventId, isRevoked: false },
      });
    }

    // Ticketing inventory (cinema + concert + sports)
    for (const [event, name, price, offerClass] of [
      [concert, "General Admission", 80, "GENERAL_ADMISSION"],
      [concert, "VIP Lounge", 250, "VIP"],
      [cinema, "Cinema Seat", 45, "RESERVED_SEAT"],
      [sports, "Match Ticket", 30, "GENERAL_ADMISSION"],
      [conference, "Delegate Pass", 150, "CORPORATE"],
    ] as const) {
      const existing = await prisma.ticket.findFirst({
        where: { eventId: event.id, name },
      });
      if (existing) {
        await prisma.ticket.update({
          where: { id: existing.id },
          data: {
            price,
            type: "PAID",
            status: "PAID",
            inventoryState: "ON_SALE",
            offerClass,
            maxQuantity: 200,
            quantity: 200,
          },
        });
      } else {
        await prisma.ticket.create({
          data: {
            eventId: event.id,
            name,
            type: "PAID",
            price,
            currency: "GHS",
            quantity: 200,
            maxQuantity: 200,
            soldCount: 3,
            status: "PAID",
            inventoryState: "ON_SALE",
            offerClass,
          },
        });
      }
    }

    // Sandbox financial transaction (practice / not real money)
    const customerId = users.customer_a.id;
    const paidTicket = await prisma.ticket.findFirst({ where: { eventId: concert.id, name: "General Admission" } });
    if (paidTicket) {
      const orderRef = "ACCEPT-SANDBOX-ORDER-001";
      let order = await prisma.ticketOrder.findFirst({ where: { eventId: concert.id, userId: customerId } });
      if (!order) {
        order = await prisma.ticketOrder.create({
          data: {
            eventId: concert.id,
            ticketId: paidTicket.id,
            userId: customerId,
            buyerName: "Ama Customer",
            buyerEmail: users.customer_a.email,
            quantity: 2,
            totalAmount: Number(paidTicket.price) * 2,
            currency: "GHS",
            status: "PAID",
          },
        });
      }
      await prisma.payment.upsert({
        where: { reference: orderRef },
        create: {
          userId: customerId,
          reference: orderRef,
          provider: "PAYSTACK",
          purpose: "TICKET_PURCHASE",
          amount: Number(paidTicket.price) * 2,
          currency: "GHS",
          status: "SUCCESSFUL",
          ticketOrderId: order.id,
          metadata: { sandbox: true, note: "Founder acceptance practice payment — not real money" },
        },
        update: {
          status: "SUCCESSFUL",
          metadata: { sandbox: true, note: "Founder acceptance practice payment — not real money" },
        },
      });
    }

    // MemoryBook (funeral) — must publish an immutable revision for PDF export.
    const bookPublicId = "accept-mb-nana-yaa";
    let book = await prisma.memoryBook.findUnique({ where: { publicId: bookPublicId } });
    if (!book) {
      book = await prisma.memoryBook.create({
        data: {
          eventId: funeral.id,
          publicId: bookPublicId,
          title: "Nana Yaa Memory Book",
          format: "PORTRAIT",
          widthMm: 210,
          heightMm: 297,
          readingExperience: "page-flip",
          designTokensJson: { theme: "warm-paper", accent: "#8B6914" },
          accessPolicyJson: { mode: "PUBLIC", passwordRequired: false },
          status: "DRAFT",
          createdById: organizerId,
        },
      });
    } else {
      book = await prisma.memoryBook.update({
        where: { id: book.id },
        data: {
          title: "Nana Yaa Memory Book",
          eventId: funeral.id,
          accessPolicyJson: { mode: "PUBLIC", passwordRequired: false },
        },
      });
    }
    const coverBlocks = [
      { id: "cover-kicker", type: "heading", role: "kicker", content: "In remembrance" },
      { id: "cover-title", type: "heading", role: "title", content: "Nana Yaa" },
      { id: "cover-subtitle", type: "text", role: "subtitle", content: "Remembrance pages for founder acceptance." },
    ];
    const cover = await prisma.memoryBookPage.findFirst({
      where: { bookId: book.id, pageType: "COVER" },
      orderBy: { sortOrder: "asc" },
    });
    if (!cover) {
      await prisma.memoryBookPage.create({
        data: {
          bookId: book.id,
          sortOrder: 0,
          pageType: "COVER",
          layoutJson: { template: "cover" },
          blocksJson: coverBlocks,
        },
      });
    } else {
      const blocks = Array.isArray(cover.blocksJson) ? cover.blocksJson : [];
      const hasTitleRole = blocks.some(
        (block) => block && typeof block === "object" && "role" in block && (block as { role?: string }).role === "title"
      );
      if (!hasTitleRole) {
        await prisma.memoryBookPage.update({
          where: { id: cover.id },
          data: { blocksJson: coverBlocks },
        });
      }
    }
    const { memoryBookService } = await import("../src/server/memorybook/service");
    const publishedView = book.publishedRevisionId
      ? await memoryBookService.getForViewer(bookPublicId, {}, { view: "published", purpose: "json" })
      : null;
    const publishedTitle = publishedView?.document?.pages
      ?.find((page) => page.pageType === "COVER")
      ?.blocksJson?.some((block) => block.role === "title");
    if (!book.publishedRevisionId || !publishedTitle) {
      const published = await memoryBookService.publish(bookPublicId, {
        userId: organizerId,
        role: users.organizer.role,
      });
      book = await prisma.memoryBook.findUniqueOrThrow({ where: { publicId: bookPublicId } });
      if (!book.publishedRevisionId) {
        throw new Error(`MemoryBook publish failed for ${bookPublicId} (status=${published.status})`);
      }
    }

    // Digital invitation link already via invitations; digital card for business owner
    await prisma.digitalBusinessCard.upsert({
      where: { slug: "accept-nana-business" },
      create: {
        userId: users.business.id,
        slug: "accept-nana-business",
        displayName: "Nana Business",
        title: "Founder",
        company: "Nana Commerce GH",
        bio: "Sandbox digital card for founder acceptance.",
        email: users.business.email,
        isPublished: true,
        subscriptionStatus: "TRIAL",
      },
      update: {
        displayName: "Nana Business",
        isPublished: true,
        userId: users.business.id,
      },
    });

    // Vendor + venue + commerce
    const vendorUserId = users.vendor.id;
    let vendor = await prisma.vendor.findFirst({ where: { userId: vendorUserId } });
    if (!vendor) {
      vendor = await prisma.vendor.create({
        data: {
          userId: vendorUserId,
          slug: "accept-akosua-catering",
          businessName: "Akosua Catering",
          category: "catering",
          description: "Sandbox catering vendor for acceptance.",
          city: "Accra",
          country: "Ghana",
            isActive: true,
            isVerified: true,
            verificationStatus: "APPROVED",
            onboardingCompletedAt: new Date(),
        },
      });
    }

    await prisma.venue.upsert({
      where: { slug: "accept-labadi-gardens" },
      create: {
        ownerId: users.venue.id,
        slug: "accept-labadi-gardens",
        name: "Labadi Beach Gardens",
        description: "Sandbox venue for acceptance.",
        capacity: 400,
        location: "Labadi, Accra",
        city: "Accra",
        region: "Greater Accra",
        priceFrom: 5000,
        priceTo: 15000,
        currency: "GHS",
        isActive: true,
        isVerified: true,
        hasParking: true,
        hasGenerator: true,
      },
      update: {
        ownerId: users.venue.id,
        isActive: true,
        name: "Labadi Beach Gardens",
      },
    });

    let merchant = await prisma.commerceMerchant.findFirst({ where: { userId: users.business.id } });
    if (!merchant) {
      merchant = await prisma.commerceMerchant.create({
        data: {
          userId: users.business.id,
          vendorId: vendor.id,
          merchantKind: "BUSINESS",
          displayName: "Nana Commerce GH",
          legalName: "Nana Commerce GH Ltd",
          verificationStatus: "VERIFIED",
          status: "ACTIVE",
          businessCategory: "retail",
          contactEmail: users.business.email,
        },
      });
    } else {
      merchant = await prisma.commerceMerchant.update({
        where: { id: merchant.id },
        data: { status: "ACTIVE", verificationStatus: "VERIFIED", displayName: "Nana Commerce GH" },
      });
    }

    const storefront = await prisma.commerceStorefront.upsert({
      where: { slug: "accept-nana-store" },
      create: {
        merchantId: merchant.id,
        slug: "accept-nana-store",
        name: "Nana Store",
        tagline: "Sandbox marketplace storefront",
        description: "Founder acceptance products and services (practice checkout).",
        category: "gifts",
        publishStatus: "PUBLISHED",
        publishedAt: new Date(),
      },
      update: {
        merchantId: merchant.id,
        publishStatus: "PUBLISHED",
        publishedAt: new Date(),
        name: "Nana Store",
      },
    });

    const productTitle = "Acceptance Gift Box";
    let product = await prisma.commerceProduct.findFirst({
      where: { merchantId: merchant.id, title: productTitle },
    });
    if (!product) {
      product = await prisma.commerceProduct.create({
        data: {
          merchantId: merchant.id,
          storefrontId: storefront.id,
          title: productTitle,
          description: "Sandbox product — COM-4 live checkout may remain gated.",
          category: "gifts",
          status: "PUBLISHED",
          currency: "GHS",
          basePriceMinor: 12000,
          publishedAt: new Date(),
        },
      });
    } else {
      await prisma.commerceProduct.update({
        where: { id: product.id },
        data: { status: "PUBLISHED", storefrontId: storefront.id, publishedAt: new Date() },
      });
    }

    // Template creator sample
    await prisma.designTemplate.upsert({
      where: { slug: "accept-template-gold-foil" },
      create: {
        slug: "accept-template-gold-foil",
        name: "Gold Foil Wedding",
        description: "Sandbox invitation template for acceptance.",
        productType: "INVITATION",
        category: "wedding",
        eventType: "WEDDING",
        style: "luxury",
        colorPalette: { primary: "#8B6914", secondary: "#F7F1E3" },
        fontPairing: { display: "Playfair Display", body: "Source Sans 3" },
        layoutType: "single-page",
        canvas: { width: 1080, height: 1920 },
        blocks: [{ type: "title", text: "Ama & Kofi" }],
        isPremium: false,
        isFeatured: true,
        isActive: true,
        approvalStatus: "APPROVED",
        createdById: users.template.id,
        designerId: users.template.id,
      },
      update: {
        name: "Gold Foil Wedding",
        isActive: true,
        isFeatured: true,
        createdById: users.template.id,
        designerId: users.template.id,
      },
    });

    // Admission officer staffed on concert
    await prisma.eventStaff.upsert({
      where: { eventId_userId: { eventId: concert.id, userId: users.admission.id } },
      create: {
        eventId: concert.id,
        userId: users.admission.id,
        role: "scanner",
        isActive: true,
      },
      update: { isActive: true, role: "scanner" },
    });

    // CelePay draft intent (not a live payment)
    const existingIntent = await prisma.celePayPaymentIntent.findFirst({
      where: { ownerUserId: users.business.id, recipientUserId: users.customer_a.id, namespace: "personal_receive" },
    });
    if (!existingIntent) {
      await prisma.celePayPaymentIntent.create({
        data: {
          ownerUserId: users.business.id,
          recipientUserId: users.customer_a.id,
          amountMinor: 5000,
          currency: "GHS",
          namespace: "personal_receive",
          status: "DRAFT",
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });
    }

    // CeleFind device (no tracking)
    const existingDevice = await prisma.celeFindDevice.findFirst({
      where: { ownerUserId: users.customer_a.id, displayName: "Acceptance Card Tracker" },
    });
    if (!existingDevice) {
      await prisma.celeFindDevice.create({
        data: {
          ownerUserId: users.customer_a.id,
          deviceClass: "CELEYOU_STANDARD",
          displayName: "Acceptance Card Tracker",
          status: "ACTIVE",
        },
      });
    }

    // CeleRewards points (not money)
    const program = await prisma.celeRewardsProgram.upsert({
      where: { code: "accept-founders-points" },
      create: {
        code: "accept-founders-points",
        name: "Founder Acceptance Points",
        unit: "points",
        active: true,
      },
      update: { active: true, name: "Founder Acceptance Points" },
    });
    const rewardsAccount = await prisma.celeRewardsAccount.upsert({
      where: { userId_programId: { userId: users.customer_a.id, programId: program.id } },
      create: { userId: users.customer_a.id, programId: program.id },
      update: {},
    });
    const ledgerCount = await prisma.celeRewardsLedgerEntry.count({ where: { accountId: rewardsAccount.id } });
    if (ledgerCount === 0) {
      await prisma.celeRewardsLedgerEntry.create({
        data: {
          accountId: rewardsAccount.id,
          programId: program.id,
          userId: users.customer_a.id,
          direction: "CREDIT",
          points: 250,
          reason: "Founder acceptance seed credit (points only — not GHS)",
        },
      });
    }

    // Event wallet sandbox ledger row
    const wallet = await prisma.wallet.upsert({
      where: { eventId: wedding.id },
      create: {
        eventId: wedding.id,
        balance: 1500,
        revenue: 1500,
        expenses: 0,
        currency: "GHS",
      },
      update: { balance: 1500, revenue: 1500 },
    });
    const txCount = await prisma.walletTransaction.count({ where: { walletId: wallet.id } });
    if (txCount === 0) {
      await prisma.walletTransaction.create({
        data: {
          walletId: wallet.id,
          eventId: wedding.id,
          type: "CREDIT",
          amount: 1500,
          currency: "GHS",
          source: "sandbox",
          reference: "ACCEPT-WALLET-SEED-001",
          description: "Sandbox gift total — practice ledger only",
          createdBy: organizerId,
        },
      });
    }

    const fingerprint = createHash("sha256")
      .update([...passwordByEmail.entries()].map(([e, p]) => `${e}:${p}`).sort().join("|"))
      .digest("hex")
      .slice(0, 12);

    const md = `# Celeventic founder acceptance accounts

Generated: ${new Date().toISOString()}
DB: isolated \`prisma/integration-test.db\` (NOT production)
Serving app: http://127.0.0.1:3000 (production mode \`next start\`)
Credential file fingerprint: ${fingerprint}

## Synthetic passwords
Each \`accept.*@celeventic.test\` account has a unique random password generated at seed time.
Passwords appear only in this file (mode 600). They are not stored in git.

## Role matrix
${credentialLines.join("\n")}

## Sample public links (localhost)
- Wedding invite: http://127.0.0.1:3000/invite/accept-invite-wedding
- Funeral invite: http://127.0.0.1:3000/invite/accept-invite-funeral
- MemoryBook: http://127.0.0.1:3000/memorybook/accept-mb-nana-yaa
- Digital card: http://127.0.0.1:3000/card/accept-nana-business
- Storefront: http://127.0.0.1:3000/store/accept-nana-store
- Discover: http://127.0.0.1:3000/discover
- Shop: http://127.0.0.1:3000/shop
- Marketplace: http://127.0.0.1:3000/marketplace

## Honesty
- Practice / sandbox payments are **not real money**.
- CelePalm biometric matching remains gated / unavailable.
- CelePay live settlement and CeleWallet live money remain gated.
- Do not use these credentials on production.

Mode 600. Outside git. Do not commit.
`;

    writeFileSync(ACCOUNTS_OUT, md, { encoding: "utf8", mode: 0o600 });
    chmodSync(ACCOUNTS_OUT, 0o600);

    console.log(JSON.stringify({
      ok: true,
      accountsFile: ACCOUNTS_OUT,
      users: Object.keys(users).length,
      events: [wedding.slug, funeral.slug, concert.slug, conference.slug, sports.slug, cinema.slug],
      memoryBook: bookPublicId,
      storefront: storefront.slug,
      product: productTitle,
    }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
