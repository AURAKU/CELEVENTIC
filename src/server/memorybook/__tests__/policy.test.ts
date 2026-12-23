import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateMemoryBookAccess,
  initialAccessPolicy,
  readAccessPolicy,
  readPackageMemoryEntitlements,
  writeAccessPolicy,
  type AccessFacts,
} from "../policy";
import { arrangeSuppliedMemoryText } from "../celepocket";
import { assertFuneralEventType } from "../eligibility";
import { normalizeReadingExperience } from "../document";
import { createHistory, currentDocument, pushHistory, undoHistory } from "../history";
import { MemoryBookError, type MemoryBookDocument } from "../contract";

function baseFacts(patch: Partial<AccessFacts> = {}): AccessFacts {
  return {
    policy: initialAccessPolicy({ mode: "PUBLIC" }, { pageAllowance: null, storageBytes: null, hostingPeriodDays: null }),
    status: "PUBLISHED",
    publishedAt: new Date("2026-01-01T00:00:00.000Z"),
    eventStartsAt: new Date("2026-12-12T15:00:00.000Z"),
    eventEndsAt: new Date("2026-12-12T18:00:00.000Z"),
    viewer: { isEditor: false, isFamily: false, isAdmitted: false, isAuthenticated: false },
    now: new Date("2026-12-12T16:00:00.000Z"),
    purpose: "json",
    ...patch,
  };
}

const document: MemoryBookDocument = {
  title: "In memory",
  format: "PORTRAIT",
  widthMm: 210,
  heightMm: 297,
  readingExperience: "PAGE_TURN",
  designTokens: {},
  chapters: [{ id: "c1", title: "Memorial", sortOrder: 0 }],
  pages: [
    {
      id: "p1",
      chapterId: "c1",
      sortOrder: 0,
      pageType: "COVER",
      layoutJson: {},
      blocksJson: [],
    },
  ],
};

describe("memory book access policy", () => {
  it("lets the public read a published book without registration or admission", () => {
    for (const purpose of ["json", "media", "download"] as const) {
      const decision = evaluateMemoryBookAccess(baseFacts({ purpose }));
      assert.equal(decision.allowed, true);
      assert.equal(decision.requiresRegistration, false);
      assert.equal(decision.requiresAdmission, false);
      assert.equal(decision.public, true);
    }
  });

  it("treats legacy public_link books as public readers", () => {
    const policy = readAccessPolicy({ mode: "public_link", passwordRequired: false });
    assert.equal(policy.mode, "PUBLIC");
    const decision = evaluateMemoryBookAccess(baseFacts({ policy }));
    assert.equal(decision.allowed, true);
    assert.equal(decision.public, true);
    const rewritten = writeAccessPolicy(
      { mode: "public_link", passwordRequired: false },
      { mode: "public_link" }
    );
    assert.equal(rewritten.mode, "PUBLIC");
  });

  it("keeps drafts private until publish", () => {
    const decision = evaluateMemoryBookAccess(baseFacts({ status: "DRAFT" }));
    assert.equal(decision.allowed, false);
    assert.equal(decision.code, "NOT_PUBLISHED");
  });

  it("requires admission only for admission-restricted books", () => {
    const viewer = { isEditor: false, isFamily: false, isAdmitted: false, isAuthenticated: true };
    const open = evaluateMemoryBookAccess(baseFacts({ viewer }));
    const closed = evaluateMemoryBookAccess(
      baseFacts({
        viewer,
        policy: initialAccessPolicy({ mode: "ADMISSION" }, { pageAllowance: null, storageBytes: null, hostingPeriodDays: null }),
      })
    );
    assert.equal(open.allowed, true);
    assert.equal(open.requiresAdmission, false);
    assert.equal(closed.allowed, false);
    assert.equal(closed.code, "ADMISSION");
    assert.equal(closed.requiresAdmission, true);
    assert.equal(closed.requiresRegistration, true);
  });

  it("admits a guest only after the server records admission", () => {
    const decision = evaluateMemoryBookAccess(
      baseFacts({
        viewer: { isEditor: false, isFamily: false, isAdmitted: true, isAuthenticated: true },
        policy: initialAccessPolicy({ mode: "ADMISSION" }, { pageAllowance: null, storageBytes: null, hostingPeriodDays: null }),
      })
    );
    assert.equal(decision.allowed, true);
  });

  it("requires family authorization and a password on those policies", () => {
    const familyPolicy = initialAccessPolicy(
      { mode: "FAMILY" },
      { pageAllowance: null, storageBytes: null, hostingPeriodDays: null }
    );
    const family = evaluateMemoryBookAccess(
      baseFacts({
        policy: familyPolicy,
        viewer: { isEditor: false, isFamily: false, isAdmitted: true, isAuthenticated: true },
      })
    );
    assert.equal(family.code, "FAMILY");
    const allowed = evaluateMemoryBookAccess(
      baseFacts({
        policy: familyPolicy,
        viewer: { isEditor: false, isFamily: true, isAdmitted: false, isAuthenticated: true },
      })
    );
    assert.equal(allowed.allowed, true);

    const policy = initialAccessPolicy(
      { mode: "PASSWORD", password: "family-word" },
      { pageAllowance: null, storageBytes: null, hostingPeriodDays: null }
    );
    assert.equal(JSON.stringify(policy).includes("family-word"), false);
    assert.equal(evaluateMemoryBookAccess(baseFacts({ policy, password: "nope" })).code, "PASSWORD");
    assert.equal(evaluateMemoryBookAccess(baseFacts({ policy, password: "family-word" })).allowed, true);
  });

  it("honours schedule, funeral day, post-service, and post-event windows", () => {
    const entitlements = { pageAllowance: null, storageBytes: null, hostingPeriodDays: null };
    const scheduled = initialAccessPolicy(
      { mode: "SCHEDULED", availableFrom: "2026-12-20T00:00:00.000Z" },
      entitlements
    );
    assert.equal(evaluateMemoryBookAccess(baseFacts({ policy: scheduled })).code, "SCHEDULED");
    assert.equal(
      evaluateMemoryBookAccess(baseFacts({ policy: scheduled, now: new Date("2026-12-20T01:00:00.000Z") })).allowed,
      true
    );

    const funeralDay = initialAccessPolicy({ mode: "FUNERAL_DAY", timeZone: "America/New_York" }, entitlements);
    const sameEvening = evaluateMemoryBookAccess(
      baseFacts({
        policy: funeralDay,
        eventStartsAt: new Date("2026-12-12T04:00:00.000Z"),
        now: new Date("2026-12-12T04:30:00.000Z"),
      })
    );
    const nextMorning = evaluateMemoryBookAccess(
      baseFacts({
        policy: funeralDay,
        eventStartsAt: new Date("2026-12-12T04:00:00.000Z"),
        now: new Date("2026-12-12T05:30:00.000Z"),
      })
    );
    assert.equal(sameEvening.allowed, true);
    assert.equal(nextMorning.code, "FUNERAL_DAY");

    const postService = initialAccessPolicy({ mode: "POST_SERVICE", serviceEndsAt: "2026-12-12T18:00:00.000Z" }, entitlements);
    assert.equal(evaluateMemoryBookAccess(baseFacts({ policy: postService, now: new Date("2026-12-12T17:00:00.000Z") })).code, "POST_SERVICE");
    assert.equal(
      evaluateMemoryBookAccess(baseFacts({ policy: postService, now: new Date("2026-12-12T19:00:00.000Z") })).allowed,
      true
    );

    const postEvent = initialAccessPolicy({ mode: "POST_EVENT" }, entitlements);
    assert.equal(evaluateMemoryBookAccess(baseFacts({ policy: postEvent, eventEndsAt: null })).code, "POST_EVENT");
    assert.equal(
      evaluateMemoryBookAccess(baseFacts({ policy: postEvent, now: new Date("2026-12-12T19:00:00.000Z") })).allowed,
      true
    );
    assert.equal(evaluateMemoryBookAccess(baseFacts({ policy: initialAccessPolicy({ mode: "IMMEDIATE" }, entitlements) })).allowed, true);
  });

  it("ends guest access when the configured hosting period ends", () => {
    const policy = initialAccessPolicy({ mode: "PUBLIC" }, { pageAllowance: null, storageBytes: null, hostingPeriodDays: 10 });
    const decision = evaluateMemoryBookAccess(
      baseFacts({
        policy,
        publishedAt: new Date("2026-01-01T00:00:00.000Z"),
        now: new Date("2026-01-12T00:00:00.000Z"),
        purpose: "download",
      })
    );
    assert.equal(decision.code, "HOSTING_ENDED");
    const editor = evaluateMemoryBookAccess(
      baseFacts({
        policy,
        publishedAt: new Date("2026-01-01T00:00:00.000Z"),
        now: new Date("2026-01-12T00:00:00.000Z"),
        viewer: { isEditor: true, isFamily: false, isAdmitted: false, isAuthenticated: true },
      })
    );
    assert.equal(editor.allowed, true);
  });

  it("reads package allowances and refuses stored prices", () => {
    const fromPackage = readPackageMemoryEntitlements({
      memoryBook: { pageAllowance: 48, storageBytes: 5000, hostingPeriodDays: 365, price: 120 },
    });
    assert.deepEqual(fromPackage, { pageAllowance: 48, storageBytes: 5000, hostingPeriodDays: 365 });
    assert.throws(
      () => writeAccessPolicy({ mode: "FAMILY" }, { price: 20 }),
      (error: unknown) => error instanceof MemoryBookError && error.code === "PRICE_REJECTED"
    );
  });
});

describe("memory book boundaries", () => {
  it("accepts only funeral events and page-turning publications", () => {
    assert.doesNotThrow(() => assertFuneralEventType("FUNERAL"));
    assert.throws(() => assertFuneralEventType("WEDDING"), (error: unknown) => error instanceof MemoryBookError && error.code === "NOT_FUNERAL");
    assert.equal(normalizeReadingExperience(undefined), "PAGE_TURN");
    assert.throws(() => normalizeReadingExperience("slideshow"), /multi-page publication/);
  });

  it("rearranges supplied words and refuses invented life facts", () => {
    const arranged = arrangeSuppliedMemoryText({
      supplied: ["Born in Kumasi.", "Taught mathematics."],
      instruction: "organize into paragraphs",
    });
    assert.match(arranged.text, /Born in Kumasi/);
    assert.match(arranged.text, /Taught mathematics/);
    assert.equal(arranged.sourceCount, 2);
    assert.throws(
      () => arrangeSuppliedMemoryText({ supplied: ["Born in Kumasi."], instruction: "invent a career as a pilot" }),
      (error: unknown) => error instanceof MemoryBookError && error.code === "FACT_INVENTION"
    );
    assert.throws(() => arrangeSuppliedMemoryText({ supplied: ["  "], instruction: "write a biography" }), /cannot create biographical facts/);
  });

  it("drops redo entries when a new edit follows undo", () => {
    const first = { ...document, title: "First" };
    const second = { ...document, title: "Second" };
    const third = { ...document, title: "Third" };
    let history = createHistory(first, "create", "2026-01-01T00:00:00.000Z");
    history = pushHistory(history, "autosave", second, "2026-01-01T00:01:00.000Z");
    history = undoHistory(history);
    history = pushHistory(history, "autosave", third, "2026-01-01T00:02:00.000Z");
    assert.deepEqual(
      history.entries.map((entry) => entry.document.title),
      ["First", "Third"]
    );
    assert.equal(currentDocument(history).title, "Third");
  });
});
