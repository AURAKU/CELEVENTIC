/**
 * Prepare isolated synthetic acceptance account plan (does not touch production).
 *
 * Creates lab users only when CELEVENTIC_SYNTHETIC_SEED=1 and DATABASE_URL points
 * at a non-production SQLite/Postgres lab database.
 *
 *   CELEVENTIC_SYNTHETIC_SEED=1 DATABASE_URL=file:/tmp/cele-accept.db \
 *     npx tsx scripts/prepare-synthetic-acceptance-accounts.ts
 *
 * Default (no seed flag): prints the role matrix only — safe.
 */
import { randomBytes } from "node:crypto";

const ROLES = [
  { key: "customer_a", email: "accept.customer.a@celeventic.test", label: "Customer A" },
  { key: "customer_b", email: "accept.customer.b@celeventic.test", label: "Customer B" },
  { key: "customer_c", email: "accept.customer.c@celeventic.test", label: "Customer C" },
  { key: "merchant", email: "accept.merchant@celeventic.test", label: "Merchant" },
  { key: "organizer", email: "accept.organizer@celeventic.test", label: "Event organizer" },
  { key: "admin", email: "accept.admin@celeventic.test", label: "Administrator" },
] as const;

console.log("Synthetic acceptance roles (never use owner production credentials):");
for (const r of ROLES) {
  console.log(`- ${r.key}: ${r.email} (${r.label})`);
}

if (process.env.CELEVENTIC_SYNTHETIC_SEED !== "1") {
  console.log("\nDry run only. Set CELEVENTIC_SYNTHETIC_SEED=1 to insert into the configured lab DB.");
  console.log("Passwords are generated per seed run and printed once — store in a secrets vault.");
  process.exit(0);
}

const url = process.env.DATABASE_URL || "";
if (!url || /production|prod\.db|hostinger/i.test(url)) {
  console.error("Refusing seed: DATABASE_URL looks missing or production-like.");
  process.exit(1);
}

async function main() {
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    for (const r of ROLES) {
      const password = randomBytes(12).toString("base64url");
      // Use the same hasher as runtime login (bcryptjs, app rounds).
      const { hashPassword } = await import("../src/lib/auth/password");
      const passwordHash = await hashPassword(password);
      const user = await prisma.user.upsert({
        where: { email: r.email },
        create: {
          email: r.email,
          name: r.label,
          passwordHash,
          role: r.key === "admin" ? "ADMIN" : "ORGANIZER",
          status: "ACTIVE",
          isVerified: true,
          emailVerified: new Date(),
        },
        // Re-seed must rotate the lab password so acceptance can sign in when
        // prior SEED lines were not retained. Never point DATABASE_URL at prod.
        update: {
          name: r.label,
          passwordHash,
          status: "ACTIVE",
          isVerified: true,
          emailVerified: new Date(),
        },
      });
      console.log(`SEED ${r.key} id=${user.id} email=${r.email} password=${password}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
