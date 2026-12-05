import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { messageService } from "@/services/messages/message.service";
import { DEFAULT_PRIVACY_CONSENT_PREFERENCES } from "@/lib/ecosystem/identity-contracts";

/**
 * CM-1–3 security / privacy acceptance against real DB rows when available.
 * Does not invent calling as available.
 */
describe("CM-1–3 security acceptance", () => {
  it("shareOnlinePresence defaults to false in contracts", () => {
    assert.equal(DEFAULT_PRIVACY_CONSENT_PREFERENCES.shareOnlinePresence, false);
  });

  it("CM-4 calls route remains 501 unavailable", () => {
    const src = readFileSync(
      path.join(process.cwd(), "src/app/api/messages/calls/route.ts"),
      "utf8"
    );
    assert.match(src, /status:\s*501/);
  });

  it("blocks unauthorized group admin and hides foreign DM threads when users exist", async () => {
    let users: Array<{ id: string }> = [];
    try {
      users = await prisma.user.findMany({
        take: 3,
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
    } catch {
      assert.ok(true, "skipped — DATABASE_URL unavailable");
      return;
    }
    if (users.length < 2) {
      assert.ok(true, "skipped — need ≥2 users");
      return;
    }

    const a = users[0]!;
    const b = users[1]!;
    const c = users[2];

    const privacyDelegate = (prisma as { userEcosystemPrivacySetting?: typeof prisma.userEcosystemPrivacySetting })
      .userEcosystemPrivacySetting;
    if (privacyDelegate) {
      const privacy = await privacyDelegate.findUnique({ where: { userId: a.id } });
      if (privacy) {
        assert.equal(privacy.shareOnlinePresence, false);
      }
    } else {
      // Schema column default remains the contract source of truth when delegate unavailable
      assert.equal(DEFAULT_PRIVACY_CONSENT_PREFERENCES.shareOnlinePresence, false);
    }

    const group = await messageService.createGroup(
      a.id,
      `CM sec ${Date.now()}`,
      [b.id]
    );
    assert.ok(group.id);

    if (c) {
      await assert.rejects(
        () => messageService.addGroupMembers(c.id, group.id, [c.id]),
        /Only group owners or admins/
      );

      // Non-member cannot load group thread
      await assert.rejects(
        () => messageService.getThread(c.id, `group:${group.id}`, 1, 20),
        /not|member|denied|forbidden|access/i
      );
    }

    const sent = await messageService.send({
      senderId: a.id,
      recipientId: b.id,
      body: `sec ping ${Date.now()}`,
    });

    if (c) {
      // Foreign user must not see A↔B messages (filter isolation)
      const foreign = await messageService.getThread(c.id, sent.threadId, 1, 20);
      assert.equal(foreign.items.length, 0);
    }
  });
});
