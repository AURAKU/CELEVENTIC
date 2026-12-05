import { writeFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { createIsolatedTestDatabase } from "@/services/celeyou-production/__tests__/test-db-helper";

async function main() {
  const { tmpDir, databaseUrl, dbPath } = createIsolatedTestDatabase("cw-browser-");
  process.env.DATABASE_URL = databaseUrl;
  const { prisma } = await import("@/lib/prisma");
  const passwordHash = await bcrypt.hash("Phase102!Pass", 10);

  await prisma.user.create({
    data: {
      id: "usr_p102_admin",
      name: "Ama Mensah (Admin)",
      email: "phase102-admin@celeventic.local",
      username: "amaboss",
      role: "SUPER_ADMIN",
      status: "ACTIVE",
      passwordHash,
      accountType: "EVENT_OWNER",
      onboardingCompletedAt: new Date(),
    },
  });

  await prisma.user.create({
    data: {
      id: "usr_p102_kwame",
      name: "Kwame Osei",
      email: "phase102-kwame@celeventic.local",
      username: "kwamepay",
      role: "ORGANIZER",
      status: "ACTIVE",
      passwordHash,
      accountType: "EVENT_OWNER",
      onboardingCompletedAt: new Date(),
    },
  });

  const meta = { tmpDir, databaseUrl, dbPath };
  writeFileSync("/tmp/cw-browser-db.json", JSON.stringify(meta, null, 2));
  console.log(JSON.stringify(meta));
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  process.exit(1);
});
