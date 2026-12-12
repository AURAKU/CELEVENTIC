import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { ECOSYSTEM_FEATURE_DEFINITIONS } from "@/lib/ecosystem/feature-flags";
import { standardCardRecoveryFacts } from "@/lib/ecosystem/celefind";
import {
  CELEFIND_RECOVERY_PAGE_SIZE,
  listCeleFindRecovery,
  recoveryActorId,
  recoveryRequestHasLocation,
  setCeleFindRecoveryMark,
  type CeleFindRecoveryMarkRecord,
  type CeleFindRecoveryRepository,
  type OwnedCardRecord,
} from "../recovery.service";

const MARK_KEYS = ["id", "ownerUserId", "cardId", "status", "createdAt", "updatedAt"];

function memoryRepo(cards: OwnedCardRecord[]): CeleFindRecoveryRepository & {
  marks: CeleFindRecoveryMarkRecord[];
  saves: number;
} {
  const marks: CeleFindRecoveryMarkRecord[] = [];
  let seq = 0;
  let saves = 0;
  return {
    marks,
    get saves() {
      return saves;
    },
    async countOwnedCards(ownerUserId) {
      return cards.filter((card) => card.ownerUserId === ownerUserId).length;
    },
    async listOwnedCards(ownerUserId, query) {
      return cards
        .filter((card) => card.ownerUserId === ownerUserId)
        .slice(query.skip, query.skip + query.take);
    },
    async findOwnedCard(ownerUserId, cardId) {
      return cards.find((card) => card.ownerUserId === ownerUserId && card.id === cardId) ?? null;
    },
    async findMark(ownerUserId, cardId) {
      return marks.find((mark) => mark.ownerUserId === ownerUserId && mark.cardId === cardId) ?? null;
    },
    async listMarks(ownerUserId, cardIds) {
      const allowed = new Set(cardIds);
      return marks.filter((mark) => mark.ownerUserId === ownerUserId && allowed.has(mark.cardId));
    },
    async saveMark(input) {
      saves += 1;
      const status = input.status === "MISSING" || input.status === "RECOVERED" ? input.status : null;
      if (!status) throw new Error("Recovery mark status is invalid.");
      const stored = {
        id: input.id ?? `mark_${++seq}`,
        ownerUserId: input.ownerUserId,
        cardId: input.cardId,
        status,
        createdAt: input.createdAt,
        updatedAt: input.updatedAt,
      };
      const index = marks.findIndex((mark) => mark.id === stored.id);
      if (index >= 0) marks[index] = stored;
      else marks.push(stored);
      return stored;
    },
  };
}

function clock(stamps: string[]) {
  let index = 0;
  return () => new Date(stamps[Math.min(index++, stamps.length - 1)]!);
}

describe("CeleFind owner lost mode", () => {
  const ownerCard: OwnedCardRecord = {
    id: "card_owner_1",
    ownerUserId: "owner_1",
    displayName: "Studio card",
  };
  const otherCard: OwnedCardRecord = {
    id: "card_other_1",
    ownerUserId: "owner_2",
    displayName: "Other card",
  };

  it("opens with no missing mark and keeps passive facts unsupported for tracking", async () => {
    const repo = memoryRepo([ownerCard, otherCard]);
    const listed = await listCeleFindRecovery("owner_1", repo);
    assert.equal(listed.cards.length, 1);
    assert.equal(listed.cards[0]?.cardId, ownerCard.id);
    assert.equal(listed.cards[0]?.mark, null);
    assert.equal(listed.cards[0]?.missing, false);
    assert.equal(listed.liveTracking, false);
    assert.equal(listed.locationStored, false);
    assert.deepEqual(listed.capabilities, standardCardRecoveryFacts());
    assert.equal(listed.capabilities.passiveNfc, "VERIFIED");
    assert.equal(listed.capabilities.qrRecovery, "VERIFIED");
    assert.equal(listed.capabilities.gps, "UNSUPPORTED");
    assert.equal(listed.capabilities.bleNearbyDiscovery, "UNSUPPORTED");
    assert.equal(listed.capabilities.appleFindMy, "UNSUPPORTED");
    assert.equal(listed.capabilities.googleFindHub, "UNSUPPORTED");
    assert.equal("location" in listed, false);
    assert.equal("lastSeen" in listed, false);
    assert.equal(repo.marks.length, 0);
  });

  it("lets the owner mark a card missing and later recovered without a location", async () => {
    const repo = memoryRepo([ownerCard]);
    const now = clock(["2026-12-10T12:00:00.000Z", "2026-12-10T13:00:00.000Z", "2026-12-10T14:00:00.000Z"]);

    const missing = await setCeleFindRecoveryMark(
      { ownerUserId: "owner_1", cardId: ownerCard.id, status: "MISSING", latitude: 5.6 } as {
        ownerUserId: string;
        cardId: string;
        status: "MISSING";
      },
      repo,
      now
    );
    assert.equal(missing.httpStatus, 200);
    assert.equal(missing.persisted, true);
    assert.equal(missing.mark && missing.mark.status, "MISSING");
    assert.equal(missing.locationStored, false);
    assert.deepEqual(Object.keys(repo.marks[0] ?? {}).sort(), [...MARK_KEYS].sort());
    assert.equal("latitude" in (repo.marks[0] ?? {}), false);

    const again = await setCeleFindRecoveryMark(
      { ownerUserId: "owner_1", cardId: ownerCard.id, status: "MISSING" },
      repo,
      now
    );
    assert.equal(again.idempotentReplay, true);
    assert.equal(again.persisted, false);
    assert.equal(repo.marks.length, 1);
    assert.equal(repo.saves, 1);

    const recovered = await setCeleFindRecoveryMark(
      { ownerUserId: "owner_1", cardId: ownerCard.id, status: "RECOVERED" },
      repo,
      now
    );
    assert.equal(recovered.httpStatus, 200);
    assert.equal(recovered.persisted, true);
    assert.equal(recovered.mark && recovered.mark.status, "RECOVERED");
    assert.equal(recovered.mark && recovered.mark.createdAt, "2026-12-10T12:00:00.000Z");
    assert.equal(recovered.mark && recovered.mark.updatedAt, "2026-12-10T13:00:00.000Z");
    assert.equal(repo.marks.length, 1);

    const recoveredAgain = await setCeleFindRecoveryMark(
      { ownerUserId: "owner_1", cardId: ownerCard.id, status: "RECOVERED" },
      repo,
      now
    );
    assert.equal(recoveredAgain.idempotentReplay, true);
    assert.equal(recoveredAgain.persisted, false);
    assert.equal(repo.saves, 2);

    const missingAgain = await setCeleFindRecoveryMark(
      { ownerUserId: "owner_1", cardId: ownerCard.id, status: "MISSING" },
      repo,
      now
    );
    assert.equal(missingAgain.persisted, true);
    assert.equal(missingAgain.mark && missingAgain.mark.status, "MISSING");
    assert.equal(missingAgain.mark && missingAgain.mark.createdAt, "2026-12-10T12:00:00.000Z");
    assert.equal(missingAgain.mark && missingAgain.mark.updatedAt, "2026-12-10T14:00:00.000Z");
    assert.equal(repo.marks.length, 1);

    const listed = await listCeleFindRecovery("owner_1", repo);
    assert.equal(listed.cards[0]?.missing, true);
    assert.equal(listed.cards[0]?.mark?.status, "MISSING");
    assert.equal(listed.capabilities.gps, "UNSUPPORTED");
  });

  it("refuses a finder, an anonymous caller, and recovery before a missing mark", async () => {
    const repo = memoryRepo([ownerCard, otherCard]);
    assert.equal(recoveryActorId(null), null);
    assert.equal(recoveryActorId(undefined), null);
    assert.equal(recoveryActorId("  "), null);
    assert.equal(recoveryActorId("owner_1"), "owner_1");
    await assert.rejects(() => listCeleFindRecovery("  ", repo), /signed-in owner/);
    await assert.rejects(
      () => setCeleFindRecoveryMark({ ownerUserId: "", cardId: ownerCard.id, status: "MISSING" }, repo),
      /signed-in owner/
    );

    const finder = await setCeleFindRecoveryMark(
      { ownerUserId: "owner_2", cardId: ownerCard.id, status: "MISSING" },
      repo
    );
    assert.equal(finder.httpStatus, 404);
    assert.equal(finder.code, "NOT_OWNED");
    assert.equal(finder.persisted, false);
    assert.equal(repo.marks.length, 0);

    const early = await setCeleFindRecoveryMark(
      { ownerUserId: "owner_1", cardId: ownerCard.id, status: "RECOVERED" },
      repo
    );
    assert.equal(early.httpStatus, 409);
    assert.equal(early.code, "NOT_MISSING");
    assert.equal(repo.marks.length, 0);
    assert.equal(repo.saves, 0);

    const bad = await setCeleFindRecoveryMark(
      { ownerUserId: "owner_1", cardId: ownerCard.id, status: "LOST" },
      repo
    );
    assert.equal(bad.code, "INVALID_STATUS");
    assert.equal(recoveryRequestHasLocation({ cardId: ownerCard.id, action: "MISSING" }), false);
    assert.equal(recoveryRequestHasLocation({ latitude: 1, cardId: ownerCard.id }), true);
    assert.equal(recoveryRequestHasLocation({ last_seen: "accra" }), true);
    assert.equal(recoveryRequestHasLocation({ gps: true }), true);
  });

  it("returns one page of owned cards and loads marks only for that page", async () => {
    const total = CELEFIND_RECOVERY_PAGE_SIZE + 1;
    const owned = Array.from({ length: total }, (_, index) => ({
      id: `card_${String(index).padStart(4, "0")}`,
      ownerUserId: "owner_1",
      displayName: `Card ${index}`,
    }));
    const repo = memoryRepo([...owned, otherCard]);
    await setCeleFindRecoveryMark(
      { ownerUserId: "owner_1", cardId: owned[0]!.id, status: "MISSING" },
      repo
    );
    await setCeleFindRecoveryMark(
      { ownerUserId: "owner_1", cardId: owned[total - 1]!.id, status: "MISSING" },
      repo
    );

    const first = await listCeleFindRecovery("owner_1", repo, { page: 1 });
    assert.equal(first.total, total);
    assert.equal(first.pages, 2);
    assert.equal(first.page, 1);
    assert.equal(first.limit, CELEFIND_RECOVERY_PAGE_SIZE);
    assert.equal(first.cards.length, CELEFIND_RECOVERY_PAGE_SIZE);
    assert.equal(first.cards[0]?.cardId, owned[0]!.id);
    assert.equal(first.cards[0]?.missing, true);
    assert.equal(first.cards.some((card) => card.cardId === owned[total - 1]!.id), false);
    assert.equal(first.liveTracking, false);
    assert.equal(first.locationStored, false);
    assert.equal(first.capabilities.gps, "UNSUPPORTED");

    const last = await listCeleFindRecovery("owner_1", repo, { page: "99" });
    assert.equal(last.page, 2);
    assert.equal(last.cards.length, 1);
    assert.equal(last.cards[0]?.cardId, owned[total - 1]!.id);
    assert.equal(last.cards[0]?.missing, true);
    assert.equal(last.locationStored, false);

    const empty = await listCeleFindRecovery("owner_9", repo, { page: 4 });
    assert.equal(empty.total, 0);
    assert.equal(empty.page, 1);
    assert.equal(empty.cards.length, 0);
  });

  it("keeps the preview flag off and does not change production lifecycle or NFC revocation", () => {
    assert.equal(ECOSYSTEM_FEATURE_DEFINITIONS.celefindPreview.defaultEnabled, false);

    const service = readFileSync(new URL("../recovery.service.ts", import.meta.url), "utf8");
    const repository = readFileSync(new URL("../recovery.repository.ts", import.meta.url), "utf8");
    const page = readFileSync(new URL("../../../app/dashboard/celefind/page.tsx", import.meta.url), "utf8");
    const panel = readFileSync(
      new URL("../../../components/ecosystem/celefind-recovery-panel.tsx", import.meta.url),
      "utf8"
    );
    const migration = readFileSync(
      new URL("../../../../prisma/migrations/20261210200000_celefind_recovery_marks/migration.sql", import.meta.url),
      "utf8"
    );

    for (const source of [service, repository, page, panel]) {
      assert.equal(source.includes("applyPhysicalCardLifecycleAction"), false);
      assert.equal(source.includes("smartCardNfcDevice"), false);
    }
    assert.equal(repository.includes("latitude"), false);
    assert.equal(page.includes("latitude"), false);
    assert.equal(panel.includes("latitude"), false);
    assert.equal(service.includes("latitude:"), false);
    assert.match(page, /CELEFIND_DASHBOARD_PATH|\/dashboard\/celefind/);
    assert.match(page, /listCeleFindRecovery/);
    assert.match(page, /Find My/);
    assert.match(page, /Find Hub/);
    assert.match(panel, /min-h-11/);
    assert.match(panel, /min-w-11/);
    assert.equal(panel.includes("live GPS"), false);
    assert.match(migration, /ownerUserId/);
    assert.match(migration, /cardId/);
    assert.match(migration, /MISSING/);
    assert.match(migration, /RECOVERED/);
    assert.equal(migration.toLowerCase().includes("latitude"), false);
    assert.equal(migration.toLowerCase().includes("longitude"), false);
  });
});
