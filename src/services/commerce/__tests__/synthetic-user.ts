import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";

/** Dedicated synthetic user so commerce tests do not share or wipe seeded accounts. */
export async function createCommerceTestUser(label: string): Promise<{ id: string }> {
  const stamp = randomUUID();
  return prisma.user.create({
    data: {
      name: label,
      email: `${label}-${stamp}@example.test`.toLowerCase().replace(/[^a-z0-9@.-]/g, "-"),
    },
    select: { id: true },
  });
}
