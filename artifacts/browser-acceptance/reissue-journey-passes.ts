/**
 * Re-sign isolated journey passes with the same key the 3126 server uses.
 * Refuses every database except the disposable browser fixture.
 * Does not print tokens.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { prisma } from "@/lib/prisma";
import { ensureInvitationPass } from "@/services/admission/guest-pass.service";

const databaseUrl = process.env.DATABASE_URL ?? "";
if (!databaseUrl.includes("/tmp/browser-invite.db")) {
  console.error("refusing unexpected database");
  process.exit(1);
}

const manifestPath = "/tmp/browser-manifests/journey.json";
const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
  templates: Array<{ eventId: string; passToken: string }>;
};

async function main() {
  let reissued = 0;
  for (const item of manifest.templates) {
    const invitation = await prisma.invitation.findFirst({
      where: { eventId: item.eventId },
      select: { id: true },
    });
    if (!invitation) throw new Error("missing invitation");
    await prisma.guestPass.updateMany({
      where: {
        invitationId: invitation.id,
        status: { in: ["ACTIVE", "PARTIALLY_ADMITTED", "ADMITTED"] },
      },
      data: { status: "REISSUED" },
    });
    const issued = await ensureInvitationPass(invitation.id);
    if (!issued?.token) throw new Error("reissue failed");
    item.passToken = issued.token;
    reissued += 1;
  }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), { mode: 0o600 });
  console.log(`reissued ${reissued}`);
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : "reissue failed");
  await prisma.$disconnect();
  process.exit(1);
});
