import assert from "node:assert/strict";
import { describe, it } from "node:test";

/**
 * Disposable sqlite only. The runner must set
 * DATABASE_URL=file:/tmp/celeventic-guide-perf.db
 * before this file is loaded. It never opens production or dev databases.
 */
const DB_MARK = "/tmp/celeventic-guide-perf.db";

describe("guide directory pagination", () => {
  it("pages published tutorials, hides unpublished rows, and keeps admin counts accurate", async () => {
    assert.ok(process.env.DATABASE_URL?.includes(DB_MARK), "refusing to run without disposable sqlite");
    assert.equal(process.env.DATABASE_URL?.includes("production.db"), false);
    assert.equal(process.env.DATABASE_URL?.includes("integration-test.db"), false);
    assert.equal(process.env.DATABASE_URL?.includes("prisma/dev.db"), false);
    assert.equal(process.env.DATABASE_URL?.includes("celeventic-production"), false);

    const { prisma } = await import("@/lib/prisma");
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("celeventic-guide-perf.db"));
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("dev.db"), false);

    const {
      seedCeleventicGuides,
      listPublicGuides,
      getPublicGuideBySlug,
      listAdminGuides,
      createAdminGuide,
      updateAdminGuide,
      deleteAdminGuide,
    } = await import("../guide.service");

    await seedCeleventicGuides();
    const flagship = "how-celeventic-works";
    await prisma.helpGuide.update({ where: { slug: flagship }, data: { status: "DRAFT" } });

    const hiddenPages = await collectPublic();
    assert.equal(hiddenPages.slugs.includes(flagship), false);
    const hiddenSearch = await listPublicGuides({ q: "how celeventic works" });
    assert.equal(hiddenSearch.items.some((item) => item.slug === flagship), false);
    assert.equal(await getPublicGuideBySlug(flagship), null);
    await prisma.helpGuide.update({ where: { slug: flagship }, data: { status: "PUBLISHED" } });

    const stale = await prisma.helpGuide.findMany({
      where: { slug: { startsWith: "perf-zebraunique-" } },
      select: { id: true },
    });
    if (stale.length) {
      const ids = stale.map((row) => row.id);
      await prisma.helpGuideFeedback.deleteMany({ where: { guideId: { in: ids } } });
      await prisma.helpGuideVersion.deleteMany({ where: { guideId: { in: ids } } });
      await prisma.guideStep.deleteMany({ where: { guideId: { in: ids } } });
      await prisma.helpGuide.deleteMany({ where: { id: { in: ids } } });
    }

    const publishedIds: string[] = [];
    for (let i = 0; i < 15; i++) {
      const guide = await createAdminGuide({
        title: `Zebraunique ${String(i).padStart(2, "0")}`,
        summary: i % 2 === 0 ? "Seating walkthrough for guests" : "Organizer checklist",
        slug: `perf-zebraunique-${String(i).padStart(2, "0")}`,
        role: i % 2 === 0 ? "GUEST" : "ORGANIZER",
        category: i % 3 === 0 ? "RSVP" : "PLATFORM",
        status: "PUBLISHED",
        sortOrder: 1000 + i,
      });
      publishedIds.push(guide.id);
      await prisma.guideStep.create({
        data: { guideId: guide.id, sortOrder: 0, title: "One", body: "Stored step" },
      });
    }
    const draft = await createAdminGuide({
      title: "Zebraunique draft",
      summary: "must stay private",
      slug: "perf-zebraunique-draft",
      role: "GUEST",
      category: "PLATFORM",
      status: "DRAFT",
    });
    const archived = await createAdminGuide({
      title: "Zebraunique archived",
      summary: "must stay private",
      slug: "perf-zebraunique-archived",
      role: "GUEST",
      category: "PLATFORM",
      status: "ARCHIVED",
    });
    const adminOnly = await createAdminGuide({
      title: "Zebraunique admin",
      summary: "must stay private",
      slug: "perf-zebraunique-admin",
      role: "ADMIN",
      category: "PLATFORM",
      status: "PUBLISHED",
      adminOnly: true,
    });

    const findMany = prisma.helpGuide.findMany.bind(prisma.helpGuide);
    const calls: Array<{ take?: unknown; skip?: unknown; select?: unknown }> = [];
    prisma.helpGuide.findMany = (async (args?: { take?: unknown; skip?: unknown; select?: unknown }) => {
      calls.push(args ?? {});
      return findMany(args as never);
    }) as typeof prisma.helpGuide.findMany;

    const started = performance.now();
    const pageTwo = await listPublicGuides({ q: "zebraunique", page: 2 });
    const elapsedMs = Math.round(performance.now() - started);
    const responseBytes = Buffer.byteLength(JSON.stringify(pageTwo));
    const queryShape = calls.map((call) => ({
      take: call.take ?? null,
      skip: call.skip ?? null,
      fields: call.select ? Object.keys(call.select as object) : [],
    }));
    console.log(
      JSON.stringify({
        query: "listPublicGuides q=zebraunique page=2",
        elapsedMs,
        responseBytes,
        page: pageTwo.page,
        pages: pageTwo.pages,
        total: pageTwo.total,
        items: pageTwo.items.length,
        queries: queryShape,
      })
    );

    assert.equal(pageTwo.page, 2);
    assert.equal(pageTwo.total, 15);
    assert.equal(pageTwo.limit, 12);
    assert.equal(pageTwo.items.length, 3);
    assert.ok(elapsedMs < 5000);
    assert.ok(responseBytes < 80_000);
    for (const item of pageTwo.items) {
      assert.equal("body" in item, false);
      assert.equal("steps" in item, false);
      assert.equal("transcript" in item, false);
      assert.equal(typeof item.stepCount, "number");
      assert.equal(item.stepCount, 1);
    }
    for (const call of calls) {
      assert.equal(typeof call.take, "number");
      const fields = call.select ? Object.keys(call.select as object) : [];
      if (fields.length === 1 && fields[0] === "slug") {
        assert.ok((call.take as number) >= 1);
      } else {
        assert.ok((call.take as number) <= 12);
        assert.equal(typeof call.skip, "number");
      }
    }

    const found = await collectPublic("zebraunique");
    assert.equal(found.total, 15);
    assert.equal(found.slugs.length, 15);
    assert.equal(new Set(found.slugs).size, 15);
    assert.equal(found.slugs.includes("perf-zebraunique-draft"), false);
    assert.equal(found.slugs.includes("perf-zebraunique-archived"), false);
    assert.equal(found.slugs.includes("perf-zebraunique-admin"), false);
    assert.deepEqual(found.pageOne.filter((slug) => found.pageTwo.includes(slug)), []);
    const again = await listPublicGuides({ q: "zebraunique", page: 1 });
    assert.deepEqual(
      again.items.map((item) => item.slug),
      (await listPublicGuides({ q: "zebraunique", page: 1 })).items.map((item) => item.slug)
    );

    const past = await listPublicGuides({ q: "zebraunique", page: 99 });
    assert.equal(past.page, past.pages);
    assert.equal(past.page, 2);
    assert.equal(past.items.length, 3);

    const empty = await listPublicGuides({ q: "zzzznomatchqq" });
    assert.equal(empty.total, 0);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.deepEqual(empty.items, []);

    const rsvp = await listPublicGuides({ q: "zebraunique", category: "RSVP" });
    assert.ok(rsvp.total > 0);
    assert.ok(rsvp.total < 15);
    assert.ok(rsvp.items.every((item) => item.category === "RSVP"));
    const guests = await listPublicGuides({ q: "zebraunique", role: "GUEST" });
    assert.ok(guests.items.every((item) => item.role === "GUEST"));
    assert.equal(guests.items.some((item) => item.slug === "perf-zebraunique-draft"), false);

    const synonym = await listPublicGuides({ q: "table plan" });
    assert.equal(synonym.items.some((item) => item.slug === "perf-zebraunique-draft"), false);

    const adminAll = await listAdminGuides(1, 8, "zebraunique");
    const adminNext = await listAdminGuides(2, 8, "zebraunique");
    assert.equal(adminAll.total, 18);
    assert.equal(adminAll.page, 1);
    assert.equal(adminNext.page, 2);
    assert.equal(adminAll.items.length, 8);
    assert.equal(adminNext.items.length, 8);
    const adminIds = [...adminAll.items, ...adminNext.items].map((item) => item.id);
    for (let page = 3; page <= adminAll.pages; page++) {
      const next = await listAdminGuides(page, 8, "zebraunique");
      adminIds.push(...next.items.map((item) => item.id));
    }
    assert.equal(adminIds.length, 18);
    assert.equal(new Set(adminIds).size, 18);
    assert.deepEqual(
      adminAll.items.map((item) => item.id).filter((id) => adminNext.items.some((item) => item.id === id)),
      []
    );
    const adminPast = await listAdminGuides(9, 8, "zebraunique");
    assert.equal(adminPast.page, adminPast.pages);
    assert.equal(adminPast.page, 3);
    assert.ok(adminPast.items.length > 0);
    const adminEmpty = await listAdminGuides(4, 20, "zzzznomatchqq");
    assert.equal(adminEmpty.total, 0);
    assert.equal(adminEmpty.page, 1);
    assert.deepEqual(adminEmpty.items, []);
    const drafts = await listAdminGuides(1, 20, "zebraunique", { status: "DRAFT" });
    assert.equal(drafts.total, 1);
    assert.equal(drafts.items[0]?.slug, "perf-zebraunique-draft");
    assert.equal(drafts.items[0]?.stepCount, 0);

    const edited = await updateAdminGuide(draft.id, {
      status: "PUBLISHED",
      steps: [
        { title: "First", body: "A" },
        { title: "Second", body: "B" },
        { title: "Third", body: "C" },
      ],
    });
    assert.equal(edited?.status, "PUBLISHED");
    assert.equal(edited?.steps.length, 3);
    const listed = await listAdminGuides(1, 20, "perf-zebraunique-draft");
    assert.equal(listed.total, 1);
    assert.equal(listed.items[0]?.stepCount, 3);
    assert.equal(listed.items[0]?.status, "PUBLISHED");
    const visible = await listPublicGuides({ q: "zebraunique" });
    assert.equal(visible.total, 16);
    assert.equal(await getPublicGuideBySlug("perf-zebraunique-draft") === null, false);

    await updateAdminGuide(draft.id, { status: "DRAFT" });
    assert.equal(await getPublicGuideBySlug("perf-zebraunique-draft"), null);
    const afterUnpublish = await listPublicGuides({ q: "zebraunique" });
    assert.equal(afterUnpublish.total, 15);
    const stillCounted = await listAdminGuides(1, 20, "perf-zebraunique-draft");
    assert.equal(stillCounted.items[0]?.stepCount, 3);

    const beforeDelete = await listAdminGuides(1, 20, "zebraunique");
    await deleteAdminGuide(publishedIds[0]!);
    const afterDelete = await listAdminGuides(1, 20, "zebraunique");
    assert.equal(afterDelete.total, beforeDelete.total - 1);
    assert.equal(afterDelete.items.some((item) => item.id === publishedIds[0]), false);
    assert.equal(await getPublicGuideBySlug("perf-zebraunique-00"), null);
    const publicAfterDelete = await collectPublic("zebraunique");
    assert.equal(publicAfterDelete.slugs.includes("perf-zebraunique-00"), false);
    assert.equal(new Set(publicAfterDelete.slugs).size, publicAfterDelete.slugs.length);

    await deleteAdminGuide(draft.id);
    await deleteAdminGuide(archived.id);
    await deleteAdminGuide(adminOnly.id);
    for (const id of publishedIds.slice(1)) await deleteAdminGuide(id);

    async function collectPublic(q?: string) {
      const first = await listPublicGuides({ q, page: 1 });
      const slugs = first.items.map((item) => item.slug);
      const pageOne = [...slugs];
      let pageTwoSlugs: string[] = [];
      for (let page = 2; page <= first.pages; page++) {
        const next = await listPublicGuides({ q, page });
        if (page === 2) pageTwoSlugs = next.items.map((item) => item.slug);
        slugs.push(...next.items.map((item) => item.slug));
      }
      return { total: first.total, slugs, pageOne, pageTwo: pageTwoSlugs };
    }
  });
});
