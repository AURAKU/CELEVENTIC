import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { CURRENT_LEGAL_VERSION } from "@/lib/legal/constants";

const databaseUrl = process.env.DATABASE_URL ?? "";
if (!databaseUrl.includes("/tmp/browser-invite.db")) {
  throw new Error("refusing to seed a scanner outside /tmp/browser-invite.db");
}

const manifest = JSON.parse(
  require("node:fs").readFileSync("/tmp/browser-manifests/journey.json", "utf8")
) as { run: string; templates: { eventId: string }[] };

async function main() {
  const prisma = new PrismaClient();
  const email = `browser-scanner-${manifest.run}@example.test`;
  const password = randomBytes(18).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({
    where: { email },
    update: {
      role: "STAFF",
      status: "ACTIVE",
      passwordHash,
      accountType: "ORGANIZER",
      onboardingCompletedAt: new Date(),
      acceptedTermsVersion: CURRENT_LEGAL_VERSION,
      acceptedPrivacyVersion: CURRENT_LEGAL_VERSION,
      consentTimestamp: new Date(),
    },
    create: {
      name: `Browser Scanner ${manifest.run}`,
      email,
      role: "STAFF",
      status: "ACTIVE",
      passwordHash,
      accountType: "ORGANIZER",
      onboardingCompletedAt: new Date(),
      acceptedTermsVersion: CURRENT_LEGAL_VERSION,
      acceptedPrivacyVersion: CURRENT_LEGAL_VERSION,
      consentTimestamp: new Date(),
    },
  });
  for (const template of manifest.templates) {
    await prisma.eventStaff.upsert({
      where: { eventId_userId: { eventId: template.eventId, userId: user.id } },
      update: { isActive: true, role: "scanner" },
      create: { eventId: template.eventId, userId: user.id, role: "scanner", isActive: true },
    });
  }
  writeFileSync(
    "/tmp/browser-scanner.json",
    JSON.stringify({ email, password, userId: user.id, run: manifest.run }),
    { mode: 0o600 }
  );
  console.log(`scanner ready run=${manifest.run} events=${manifest.templates.length}`);
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
