import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { publicMemoryMediaUrl, toPublicReaderBook } from "../public-reader";
import type { MemoryBookView } from "../service";

function publishedView(): MemoryBookView {
  return {
    id: "book-1",
    publicId: "mbk_public01",
    eventId: "event-1",
    status: "PUBLISHED",
    view: "published",
    publishedRevisionId: "rev-1",
    revisionNumber: 1,
    title: "In remembrance",
    format: "PORTRAIT",
    widthMm: 148,
    heightMm: 210,
    readingExperience: "page-flip-book",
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
      audioAssignments: [{ mediaId: "song", scope: "book", targetId: null, role: "ambience" }],
    },
    document: {
      title: "In remembrance",
      format: "PORTRAIT",
      widthMm: 148,
      heightMm: 210,
      readingExperience: "page-flip-book",
      designTokens: { ink: "#241c16" },
      chapters: [{ id: "ch-1", title: "Life", sortOrder: 0 }],
      pages: [
        {
          id: "page-1",
          chapterId: "ch-1",
          sortOrder: 0,
          pageType: "BIOGRAPHY",
          layoutJson: {},
          blocksJson: [{ id: "block-1", kind: "text", text: "A life remembered." }],
        },
      ],
    },
    media: [
      {
        id: "media-1",
        kind: "IMAGE",
        storageKey: "memorybook/mbk_public01/portrait.jpg",
        posterKey: null,
        caption: "Portrait",
        transcript: null,
        attribution: "",
      },
      {
        id: "film",
        kind: "VIDEO",
        storageKey: "memorybook/mbk_public01/private-film.mp4",
        posterKey: "memorybook/mbk_public01/still.jpg",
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
    contributions: [],
    history: null,
  };
}

describe("public memory book reader", () => {
  it("returns the published pages and keeps secrets out of the payload", () => {
    const book = toPublicReaderBook(publishedView());
    assert.equal(book.publicId, "mbk_public01");
    assert.equal(book.pages[0]?.blocksJson[0]?.type, "text");
    assert.equal(book.pages[0]?.blocksJson[0]?.content, "A life remembered.");
    assert.equal(book.media[0]?.storageKey, "/uploads/memorybook/mbk_public01/portrait.jpg");
    assert.equal(book.media.find((item) => item.kind === "VIDEO")?.storageKey, "/uploads/memorybook/mbk_public01/private-film.mp4");
    assert.equal(book.media.find((item) => item.kind === "VIDEO")?.posterKey, "/uploads/memorybook/mbk_public01/still.jpg");
    assert.equal(book.media.find((item) => item.kind === "AUDIO")?.storageKey, "/uploads/memorybook/mbk_public01/private-song.mp3");
    const tokens = book.designTokensJson as { audioAssignments?: Array<{ mediaId?: string; role?: string }> };
    assert.equal(tokens.audioAssignments?.[0]?.mediaId, "song");
    assert.equal(tokens.audioAssignments?.[0]?.role, "ambience");
    const encoded = JSON.stringify(book);
    assert.equal(encoded.includes("passwordHash"), false);
    assert.equal(encoded.includes("contributorId"), false);
    assert.equal(encoded.includes("entitlements"), false);
  });

  it("refuses a draft view", () => {
    const draft = publishedView();
    draft.view = "draft";
    draft.status = "DRAFT";
    assert.throws(() => toPublicReaderBook(draft), /not published/);
  });

  it("drops traversal and absolute media keys", () => {
    assert.equal(publicMemoryMediaUrl("../secret.jpg"), null);
    assert.equal(publicMemoryMediaUrl("/etc/passwd"), null);
    assert.equal(publicMemoryMediaUrl("memorybook/mbk_public01/portrait.jpg"), "/uploads/memorybook/mbk_public01/portrait.jpg");
  });
});
