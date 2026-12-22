import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { prefersDoublePage } from "@/lib/memorybook-templates/spread";
import { autosaveOperation, studioBookFromApi } from "@/lib/memorybook-templates/persist";
import { memoryMediaSrc, storageKeyFromUploadBody } from "@/lib/memorybook-templates/media";
import { createMemoryBookFromTemplate, listMemorybookTemplates, readMemoryBook } from "@/lib/memorybook-templates";
import { parseDocument, starterDocument } from "@/server/memorybook/document";
import { toPublicReaderBook } from "@/server/memorybook/public-reader";
import type { MemoryBookView } from "@/server/memorybook/service";
import { snapshotFromPublishedDocument } from "@/server/memorybook-export/published-document";
import { renderMemoryBookPdf } from "@/server/memorybook-export/pdf";
import { assertSnapshot } from "@/server/memorybook-export/snapshot";

function view(): MemoryBookView {
  return {
    id: "book-1",
    publicId: "mbk_public01",
    eventId: "event-1",
    status: "PUBLISHED",
    view: "published",
    publishedRevisionId: "rev-1",
    revisionNumber: 1,
    title: "In remembrance",
    format: "LANDSCAPE",
    widthMm: 297,
    heightMm: 210,
    readingExperience: "PAGE_TURN",
    access: {
      mode: "PUBLIC",
      audience: "PUBLIC",
      hasPassword: false,
      availableFrom: null,
      availableUntil: null,
      serviceEndsAt: null,
      timeZone: null,
      entitlements: { pageAllowance: null, storageBytes: null, hostingPeriodDays: null },
    },
    designTokens: {
      ink: "#241c16",
      bodyFont: "jost",
      bodySizePt: 13,
      headingSizePt: 24,
      audioAssignments: [{ mediaId: "song", scope: "book", targetId: null, role: "ambience" }],
    },
    document: {
      title: "In remembrance",
      format: "LANDSCAPE",
      widthMm: 297,
      heightMm: 210,
      readingExperience: "PAGE_TURN",
      designTokens: { ink: "#241c16", paper: "#f7f1e8", bodyFont: "jost", bodySizePt: 13, headingSizePt: 24 },
      chapters: [{ id: "ch-1", title: "Life", sortOrder: 0 }],
      pages: [
        {
          id: "life",
          chapterId: "ch-1",
          sortOrder: 1,
          pageType: "BIOGRAPHY",
          layoutJson: { background: { color: "#f7f1e8" }, marginMm: { top: 18, right: 16, bottom: 16, left: 16 } },
          blocksJson: [
            { id: "life-copy", kind: "quote", type: "quote", content: "A life remembered." },
            { id: "film-block", kind: "video", mediaId: "film" },
            { id: "song-block", kind: "audio", mediaId: "song" },
          ],
        },
        {
          id: "back",
          chapterId: null,
          sortOrder: 2,
          pageType: "BACK_COVER",
          layoutJson: {},
          blocksJson: [],
        },
        {
          id: "cover",
          chapterId: "ch-1",
          sortOrder: 0,
          pageType: "COVER",
          layoutJson: {},
          blocksJson: [{ id: "cover-title", kind: "heading", text: "Their name" }],
        },
      ],
    },
    media: [
      {
        id: "film",
        kind: "VIDEO",
        storageKey: "memorybook/mbk_public01/private-film.mp4",
        posterKey: null,
        caption: "A still from the film",
        transcript: "Spoken line already in the book.",
        attribution: "",
      },
      {
        id: "song",
        kind: "AUDIO",
        storageKey: "memorybook/mbk_public01/private-song.mp3",
        posterKey: null,
        caption: "",
        transcript: null,
        attribution: "",
      },
    ],
    contributions: [
      {
        id: "approved-1",
        contributorId: "person-secret",
        kind: "TEXT",
        payload: { text: "She taught mathematics.", email: "cousin@example.com" },
        status: "APPROVED",
      },
      {
        id: "pending-1",
        contributorId: "person-waiting",
        kind: "TEXT",
        payload: { text: "Waiting for the next publication." },
        status: "PENDING",
      },
      {
        id: "rejected-1",
        contributorId: "person-hidden",
        kind: "TEXT",
        payload: { text: "This tribute was rejected." },
        status: "REJECTED",
      },
    ],
    history: null,
  };
}

function publishedRecord(source: MemoryBookView) {
  return {
    kind: "PUBLISHED",
    publicId: source.publicId,
    revisionNumber: source.revisionNumber,
    document: source.document,
    media: source.media,
    contributions: source.contributions,
  };
}

describe("memory book publication", () => {
  it("uses a single page on a phone and a spread when the desktop can hold one", () => {
    assert.equal(prefersDoublePage({ format: "LANDSCAPE", viewportWidth: 844, mobile: true }), false);
    assert.equal(prefersDoublePage({ format: "LANDSCAPE", viewportWidth: 1280, mobile: false }), true);
    assert.equal(prefersDoublePage({ format: "PORTRAIT", viewportWidth: 1100, mobile: false }), false);
    assert.equal(prefersDoublePage({ format: "PORTRAIT", viewportWidth: 1440, mobile: false }), true);
  });

  it("keeps the public book to published pages and approved tributes", () => {
    const book = toPublicReaderBook(view());
    assert.equal(book.readingExperience, "page-flip-book");
    assert.deepEqual(
      book.pages.map((page) => page.id),
      ["cover", "life", "published-tribute-1", "back"]
    );
    assert.equal(book.pages[1]?.blocksJson.find((block) => block.type === "quote")?.content, "A life remembered.");
    const encoded = JSON.stringify(book);
    assert.equal(encoded.includes("She taught mathematics."), true);
    assert.equal(encoded.includes("Waiting for the next publication."), false);
    assert.equal(encoded.includes("This tribute was rejected."), false);
    assert.equal(encoded.includes("person-secret"), false);
    assert.equal(encoded.includes("cousin@example.com"), false);
    assert.equal(encoded.includes("passwordHash"), false);
    assert.equal(book.media.find((item) => item.kind === "VIDEO")?.storageKey, "/uploads/memorybook/mbk_public01/private-film.mp4");
    assert.equal(book.media.find((item) => item.kind === "AUDIO")?.storageKey, "/uploads/memorybook/mbk_public01/private-song.mp3");
    const played = readMemoryBook(book);
    assert.ok(played);
    assert.equal(played.status, "PUBLISHED");
    assert.equal(played.media.find((item) => item.kind === "VIDEO")?.storageKey, "/uploads/memorybook/mbk_public01/private-film.mp4");
    assert.equal(played.media.find((item) => item.kind === "AUDIO")?.storageKey, "/uploads/memorybook/mbk_public01/private-song.mp3");
    assert.equal(played.designTokensJson.audioAssignments[0]?.mediaId, "song");
    assert.equal(played.designTokensJson.audioAssignments[0]?.role, "ambience");

    const draft = view();
    draft.view = "draft";
    draft.status = "DRAFT";
    assert.throws(() => toPublicReaderBook(draft), /not published/);
  });

  it("exports PDF pages in reading order without playable video or audio", async () => {
    const source = view();
    const snapshot = snapshotFromPublishedDocument(publishedRecord(source), { revisionId: "rev-1" });
    assertSnapshot(snapshot);
    assert.equal(snapshot.orientation, "landscape");
    assert.equal(snapshot.typeface, "sans");
    assert.deepEqual(
      snapshot.pages.map((page) => page.id),
      ["cover", "life", "published-tribute-1", "back"]
    );
    const encoded = JSON.stringify(snapshot);
    assert.equal(encoded.includes("She taught mathematics."), true);
    assert.equal(encoded.includes("This tribute was rejected."), false);
    assert.equal(encoded.includes("Waiting for the next publication."), false);
    assert.equal(encoded.includes("private-film.mp4"), false);
    assert.equal(encoded.includes("private-song.mp3"), false);
    assert.equal(encoded.includes("person-secret"), false);
    const life = snapshot.pages.find((page) => page.id === "life");
    assert.equal(life?.blocks.some((block) => block.kind === "video" && block.caption === "A still from the film"), true);
    assert.equal(life?.blocks.some((block) => block.kind === "music"), true);
    assert.equal(life?.blocks.some((block) => block.kind === "video" && "mediaUrl" in block && block.mediaUrl), false);
    assert.equal(life?.backgroundColor, "#f7f1e8");

    const rendered = await renderMemoryBookPdf(snapshot, { profile: "DIGITAL" });
    assert.equal(rendered.pageCount, snapshot.pages.length);
    assert.equal(rendered.pageSizes.length, 4);
    assert.equal(rendered.pageSizes[0]!.widthPt > rendered.pageSizes[0]!.heightPt, true);
  });

  it("prepares a starter book for the existing PDF pipeline", () => {
    const document = starterDocument({
      title: "In remembrance",
      format: "PORTRAIT",
      widthMm: 210,
      heightMm: 297,
      readingExperience: "PAGE_TURN",
      designTokens: {},
      pageTypes: ["COVER", "BIOGRAPHY", "BACK_COVER"],
    });
    const snapshot = assertSnapshot(
      snapshotFromPublishedDocument(
        {
          kind: "PUBLISHED",
          publicId: "mbk_public01",
          revisionNumber: 1,
          document,
          media: [],
          contributions: [],
        },
        { revisionId: "rev-starter" }
      )
    );
    assert.deepEqual(
      snapshot.pages.map((page) => page.id),
      document.pages.map((page) => page.id)
    );
    assert.equal(snapshot.orientation, "portrait");
  });

  it("keeps studio text in the stored document and reopens it", () => {
    const template = listMemorybookTemplates()[0];
    assert.ok(template);
    const doc = createMemoryBookFromTemplate(template.id, { eventId: "event-1", title: "Family book" });
    assert.ok(doc);
    const saved = parseDocument(autosaveOperation(doc).document);
    const quote = doc.pages.flatMap((page) => page.blocksJson).find((block) => block.content);
    assert.ok(quote?.content);
    assert.equal(
      saved.pages.flatMap((page) => page.blocksJson).some((block) => block.content === quote.content || block.text === quote.content),
      true
    );
    const reopened = studioBookFromApi({
      success: true,
      data: {
        id: "book-1",
        publicId: "mbk_public01",
        eventId: "event-1",
        status: "DRAFT",
        publishedRevisionId: null,
        title: saved.title,
        format: saved.format,
        widthMm: saved.widthMm,
        heightMm: saved.heightMm,
        readingExperience: saved.readingExperience,
        designTokens: saved.designTokens,
        document: saved,
        media: [],
        contributions: [
          {
            id: "tribute-1",
            contributorId: "hidden-person",
            status: "APPROVED",
            kind: "TEXT",
            payload: { text: "Held until publish." },
          },
        ],
        access: { mode: "FAMILY" },
      },
    });
    assert.ok(reopened);
    assert.equal(reopened.doc.publicId, "mbk_public01");
    assert.equal(reopened.accessMode, "FAMILY");
    assert.equal(reopened.contributions[0]?.text, "Held until publish.");
    assert.equal(JSON.stringify(reopened).includes("hidden-person"), false);
    assert.equal(
      reopened.doc.pages.some((page) => page.blocksJson.some((block) => block.content === quote.content)),
      true
    );
  });

  it("keeps published film and music on the guest reader and reads the registered upload key", () => {
    const template = listMemorybookTemplates()[0];
    assert.ok(template);
    const doc = createMemoryBookFromTemplate(template.id, { eventId: "event-1", title: "Family book" });
    assert.ok(doc);
    doc.status = "PUBLISHED";
    doc.media = [
      { id: "photo", kind: "IMAGE", storageKey: "memorybook/mbk/portrait.jpg", posterKey: null, caption: "Portrait", transcript: null },
      {
        id: "film",
        kind: "VIDEO",
        storageKey: "memorybook/mbk/private-film.mp4",
        posterKey: "memorybook/mbk/still.jpg",
        caption: "A still from the film",
        transcript: "Spoken line already in the book.",
      },
      {
        id: "song",
        kind: "AUDIO",
        storageKey: "memorybook/mbk/private-song.mp3",
        posterKey: null,
        caption: null,
        transcript: "Heard in the room.",
      },
    ];
    doc.designTokensJson = {
      ...doc.designTokensJson,
      audioAssignments: [{ mediaId: "song", scope: "book", targetId: null, role: "ambience" }],
    };
    const guest = readMemoryBook(doc);
    assert.ok(guest);
    assert.equal(guest.status, "PUBLISHED");
    const encoded = JSON.stringify(guest);
    assert.equal(encoded.includes("private-film.mp4"), true);
    assert.equal(encoded.includes("private-song.mp3"), true);
    assert.equal(encoded.includes("portrait.jpg"), true);
    assert.equal(encoded.includes("still.jpg"), true);
    assert.equal(encoded.includes("Spoken line already in the book."), true);
    assert.equal(guest.designTokensJson.audioAssignments.length, 1);
    assert.equal(guest.designTokensJson.audioAssignments[0]?.role, "ambience");
    const draft = readMemoryBook({ ...doc, status: "DRAFT" });
    assert.equal(draft?.status, "DRAFT");

    assert.equal(
      storageKeyFromUploadBody({
        success: true,
        data: {
          media: [
            { id: "old", storageKey: "memorybook/a/old.jpg" },
            { id: "new", storageKey: "memorybook/a/new.jpg" },
          ],
        },
      }),
      "memorybook/a/new.jpg"
    );
    assert.equal(storageKeyFromUploadBody({ url: "/uploads/memorybook/a/legacy.jpg" }), "/uploads/memorybook/a/legacy.jpg");
    assert.equal(storageKeyFromUploadBody({ storageKey: "../secret" }), null);
    assert.equal(memoryMediaSrc("memorybook/a/new.jpg", "display"), "/uploads/memorybook/a/new.jpg");
    assert.equal(memoryMediaSrc("/uploads/memorybook/a/new.jpg", "thumb"), "/uploads/memorybook/a/new.jpg");
    assert.equal(memoryMediaSrc("../secret", "full"), null);

    const page = fs.readFileSync("src/app/memorybook/[publicId]/page.tsx", "utf8");
    const client = fs.readFileSync("src/app/memorybook/[publicId]/reader-client.tsx", "utf8");
    const shell = fs.readFileSync("src/components/memorybook-studio/studio-shell.tsx", "utf8");
    assert.equal(page.includes("preview"), false);
    assert.equal(client.includes("preview"), false);
    assert.equal(client.includes("sessionStorage"), false);
    assert.equal(client.includes("silencePlayableMedia"), false);
    assert.equal(client.includes("playback={false}"), false);
    assert.match(client, /book\.status !== "PUBLISHED"/);
    assert.match(client, /setDoc\(book\)/);
    assert.match(
      client,
      /<MemorybookReader doc=\{doc\} publicId=\{publicId\} playback accessPassword=\{attempt \|\| undefined\} \/>/
    );
    assert.equal(shell.includes("?preview=1"), false);
    assert.equal(fs.existsSync("src/app/memorybook/[bookId]/page.tsx"), false);
  });
});
