import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrastRatio } from "@/lib/event-guide/theme";
import { personalizeText } from "@/lib/template-variables";
import {
  LOCKED_TICKET_FIELDS,
  QR_EDGE_INSET,
  QR_MIN_SIZE,
  TICKET_FORMATS,
  TICKET_PRODUCT_TYPE,
  TICKET_QR_PREVIEW_PAYLOAD,
  TICKET_TEMPLATES,
  alignBlock,
  changeFormat,
  createSerialQueue,
  createTicketSnapshot,
  historyCoalesce,
  historyInit,
  historyPush,
  historyRedo,
  historyUndo,
  isTicketDesignPreviewPayload,
  moveBlock,
  paginateItems,
  patchBlock,
  readTicketDesignDocument,
  recordVersion,
  resizeBlock,
  restackBlock,
  readSaveResponse,
  settleSaveResult,
  shouldWriteRecovery,
  syntheticTicketContext,
} from "../model";

describe("ticket studio model", () => {
  it("builds every starting template in every format with locked fields and a protected QR", () => {
    for (const template of TICKET_TEMPLATES) {
      for (const format of Object.keys(TICKET_FORMATS) as Array<keyof typeof TICKET_FORMATS>) {
        const snapshot = createTicketSnapshot(template.id, format);
        assert.equal(snapshot.schema.canvas.width, TICKET_FORMATS[format].width);
        assert.equal(snapshot.schema.canvas.height, TICKET_FORMATS[format].height);
        assert.equal(snapshot.schema.productType, TICKET_PRODUCT_TYPE);
        const variables = snapshot.schema.blocks.map((block) => block.variable);
        for (const field of LOCKED_TICKET_FIELDS) {
          if (format === "compact" && !["holder", "event", "gate", "seat", "class"].includes(field.key)) continue;
          assert.ok(variables.includes(field.variable), `${template.id} ${format} missing ${field.variable}`);
        }
        const qr = snapshot.schema.blocks.find((block) => block.type === "qr");
        assert.ok(qr);
        assert.equal(qr?.locked, true);
        assert.equal(qr?.variable, "{{qr_credential}}");
        assert.ok((qr?.size ?? 0) >= QR_MIN_SIZE);
        assert.equal(JSON.stringify(snapshot).includes("price"), false);
      }
    }
  });

  it("refuses edits to locked ticket copy and keeps the QR payload fixed", () => {
    const snapshot = createTicketSnapshot("concert", "landscape");
    const holder = snapshot.schema.blocks.find((block) => block.key === "holder");
    assert.ok(holder);
    const edited = patchBlock(snapshot, holder.id, { content: "forged name", variable: "{{guest_name}}", color: "#ffffff" });
    const next = edited.schema.blocks.find((block) => block.id === holder.id);
    assert.equal(next?.content, "Ticket holder  {{ticket_holder}}");
    assert.equal(next?.variable, "{{ticket_holder}}");
    assert.equal(next?.color, "#ffffff");
    const qr = snapshot.schema.blocks.find((block) => block.type === "qr");
    assert.ok(qr);
    const resized = resizeBlock(snapshot, qr.id, 20, 20);
    const protectedQr = resized.schema.blocks.find((block) => block.id === qr.id);
    assert.equal(protectedQr?.size, QR_MIN_SIZE);
    assert.equal(protectedQr?.variable, "{{qr_credential}}");
  });

  it("supports undo, redo, alignment, format changes, versions, and pagination", () => {
    const start = createTicketSnapshot("theatre", "portrait");
    let history = historyInit(start);
    const moved = alignBlock(start, `${start.templateKind}-holder`, "center");
    history = historyPush(history, moved);
    assert.equal(history.present.schema.blocks.find((block) => block.key === "holder")?.align, "center");
    history = historyUndo(history);
    assert.equal(history.present.schema.blocks.find((block) => block.key === "holder")?.align, "left");
    history = historyRedo(history);
    assert.equal(history.present.schema.blocks.find((block) => block.key === "holder")?.align, "center");

    const compact = changeFormat(history.present, "compact");
    assert.equal(compact.schema.canvas.width, TICKET_FORMATS.compact.width);
    assert.ok((compact.schema.blocks.find((block) => block.type === "qr")?.size ?? 0) >= QR_MIN_SIZE);

    const versions = recordVersion([], history.present, "Explicit save", "2026-12-09T00:00:00.000Z");
    assert.equal(versions.length, 1);
    assert.equal(versions[0]?.snapshot.format, "portrait");

    const page = paginateItems([1, 2, 3, 4, 5], 2, 2);
    assert.deepEqual(page.items, [3, 4]);
    assert.equal(page.hasMore, true);
  });

  it("renders ticket placeholders and still renders invitation placeholders", () => {
    const sample = syntheticTicketContext();
    assert.equal(personalizeText("{{ticket_holder}}", sample), "Ama Serwaa");
    assert.equal(personalizeText("{{entry_gate}}", sample), "B");
    assert.equal(personalizeText("Hello {{guest_name}}", { guest_name: "Ada" }), "Hello Ada");
    assert.equal(personalizeText("{{event_title}}", sample), "Accra Night Market Live");
  });

  it("rejects designs that try to carry pricing or admission data", () => {
    const snapshot = createTicketSnapshot("vip", "compact");
    const document = {
      kind: "ticket-design-v1",
      name: "VIP compact",
      snapshot,
      versions: [],
      updatedAt: "2026-12-09T00:00:00.000Z",
    };
    const parsed = readTicketDesignDocument(document);
    assert.equal(parsed.snapshot.templateKind, "vip");
    assert.throws(() => readTicketDesignDocument({ ...document, price: 50 }), /pricing, ownership, or admission/);
    assert.throws(() => readTicketDesignDocument({ ...document, snapshot: { ...snapshot, schema: { ...snapshot.schema, inventory: 4 } } }), /pricing, ownership, or admission/);
    assert.throws(() => readTicketDesignDocument({ ...document, paymentId: "pay_123" }), /pricing, ownership, or admission/);
  });

  it("keeps one undo step for a drag and restores the protected QR after a forged payload", () => {
    const start = createTicketSnapshot("concert", "landscape");
    const qr = start.schema.blocks.find((block) => block.type === "qr");
    assert.ok(qr);
    let history = historyInit(start);
    const first = moveBlock(start, qr.id, qr.x + 12, qr.y + 8);
    history = historyCoalesce(history, first, false);
    const second = moveBlock(start, qr.id, qr.x + 40, qr.y + 18);
    history = historyCoalesce(history, second, true);
    assert.equal(history.past.length, 1);
    assert.equal(
      history.present.schema.blocks.find((block) => block.type === "qr")?.x,
      second.schema.blocks.find((block) => block.type === "qr")?.x
    );
    const shoved = moveBlock(start, qr.id, -40, -40);
    const placed = shoved.schema.blocks.find((block) => block.type === "qr");
    assert.ok((placed?.x ?? 0) >= QR_EDGE_INSET);
    assert.ok((placed?.y ?? 0) >= QR_EDGE_INSET);
    const undone = historyUndo(history);
    assert.equal(undone.present.schema.blocks.find((block) => block.type === "qr")?.x, qr.x);

    const forged = patchBlock(start, qr.id, { variable: "{{guest_name}}", content: "https://celeventic.com/verify/legacyPlatformToken_123456", size: 20 });
    const protectedQr = forged.schema.blocks.find((block) => block.id === qr.id);
    assert.equal(protectedQr?.variable, "{{qr_credential}}");
    assert.equal(protectedQr?.content, undefined);
    assert.ok((protectedQr?.size ?? 0) >= QR_MIN_SIZE);
    assert.ok((protectedQr?.x ?? 0) >= QR_EDGE_INSET);
    assert.ok((protectedQr?.y ?? 0) >= QR_EDGE_INSET);
  });

  it("rejects malformed blocks, missing QR codes, and preview payloads used as admission tokens", () => {
    const snapshot = createTicketSnapshot("conference", "portrait");
    const document = {
      kind: "ticket-design-v1",
      name: "Conference",
      snapshot,
      versions: [],
      updatedAt: "2026-12-09T00:00:00.000Z",
    };
    assert.throws(() => readTicketDesignDocument({
      ...document,
      snapshot: { ...snapshot, schema: { ...snapshot.schema, blocks: [{ id: "bad", type: "text", key: "note" }] } },
    }), /block is invalid/);
    const withoutQr = {
      ...document,
      snapshot: { ...snapshot, schema: { ...snapshot.schema, blocks: snapshot.schema.blocks.filter((block) => block.type !== "qr") } },
    };
    assert.throws(() => readTicketDesignDocument(withoutQr), /protected preview QR/);
    assert.equal(isTicketDesignPreviewPayload(TICKET_QR_PREVIEW_PAYLOAD), true);
    assert.equal(isTicketDesignPreviewPayload(`  ${TICKET_QR_PREVIEW_PAYLOAD} `), true);
    assert.equal(isTicketDesignPreviewPayload("STUDIO-GUEST-PREVIEW-NOT-VALID"), true);
    assert.equal(isTicketDesignPreviewPayload("legacyPlatformToken_123456"), false);
  });

  it("separates template regions, stacks layers, and keeps body text readable", () => {
    for (const template of TICKET_TEMPLATES) {
      for (const format of Object.keys(TICKET_FORMATS) as Array<keyof typeof TICKET_FORMATS>) {
        const snapshot = createTicketSnapshot(template.id, format);
        const qr = snapshot.schema.blocks.find((block) => block.type === "qr");
        const artwork = snapshot.schema.blocks.find((block) => block.key === "artwork");
        const title = snapshot.schema.blocks.find((block) => block.key === "title");
        const mark = snapshot.schema.blocks.find((block) => block.key === "mark");
        assert.ok(qr && artwork && title && mark);
        assert.ok((mark.y ?? 0) + (mark.fontSize ?? 12) <= (title.y ?? 0));
        const qrBox = { x: qr.x, y: qr.y, w: qr.size ?? QR_MIN_SIZE, h: qr.size ?? QR_MIN_SIZE };
        const artBox = { x: artwork.x, y: artwork.y, w: artwork.width ?? 0, h: artwork.height ?? 0 };
        const overlaps = artBox.x < qrBox.x + qrBox.w && artBox.x + artBox.w > qrBox.x && artBox.y < qrBox.y + qrBox.h && artBox.y + artBox.h > qrBox.y;
        assert.equal(overlaps, false, `${template.id} ${format} artwork overlaps the QR`);
        assert.ok(qrBox.x >= QR_EDGE_INSET && qrBox.y >= QR_EDGE_INSET);
        assert.ok(qrBox.x + qrBox.w <= snapshot.schema.canvas.width - QR_EDGE_INSET);
        const theme = TICKET_TEMPLATES.find((item) => item.id === template.id);
        assert.ok(theme);
        assert.ok((contrastRatio(theme.ink, theme.background) ?? 0) >= 4.5);
        assert.ok((contrastRatio(theme.muted, theme.background) ?? 0) >= 4.5);
        assert.ok((contrastRatio(theme.accent, theme.background) ?? 0) >= 4.5);
      }
    }

    const snapshot = createTicketSnapshot("vip", "landscape");
    const raised = restackBlock(snapshot, `${snapshot.templateKind}-artwork`, "up");
    const before = snapshot.schema.blocks.find((block) => block.key === "artwork")?.zIndex ?? 0;
    const after = raised.schema.blocks.find((block) => block.key === "artwork")?.zIndex ?? 0;
    assert.ok(after > before);
  });

  it("does not overwrite an unread recovery snapshot and serializes saves", async () => {
    assert.equal(shouldWriteRecovery({ hydrated: false, recoveryPending: false, dirty: true }), false);
    assert.equal(shouldWriteRecovery({ hydrated: true, recoveryPending: true, dirty: true }), false);
    assert.equal(shouldWriteRecovery({ hydrated: true, recoveryPending: false, dirty: false }), false);
    assert.equal(shouldWriteRecovery({ hydrated: true, recoveryPending: false, dirty: true }), true);
    const settled = settleSaveResult({
      capturedRevision: 2,
      currentRevision: 2,
      currentDraftId: "draft-a",
      draftIdAtStart: "draft-a",
    });
    assert.deepEqual(settled, { clearRecovery: true, adoptDraftId: true, status: "Design saved" });
    const stale = settleSaveResult({
      capturedRevision: 2,
      currentRevision: 3,
      currentDraftId: "draft-b",
      draftIdAtStart: "draft-a",
    });
    assert.deepEqual(stale, { clearRecovery: false, adoptDraftId: false, status: null });
    const trailingAutosave = settleSaveResult({
      capturedRevision: 4,
      currentRevision: 4,
      currentDraftId: "draft-a",
      draftIdAtStart: "draft-a",
      mode: "autosave",
      settledRevision: 4,
    });
    assert.deepEqual(trailingAutosave, { clearRecovery: false, adoptDraftId: true, status: null });
    assert.deepEqual(readSaveResponse(201, JSON.stringify({ data: { id: "draft-1" } })), { ok: true, id: "draft-1" });
    assert.deepEqual(readSaveResponse(500, ""), { ok: false, error: "Save failed (500)" });
    assert.deepEqual(readSaveResponse(400, JSON.stringify({ error: "Ticket design is invalid" })), { ok: false, error: "Ticket design is invalid" });
    assert.deepEqual(readSaveResponse(500, "<html>"), { ok: false, error: "Save failed (500)" });

    const enqueue = createSerialQueue();
    const order: string[] = [];
    let release: () => void = () => {};
    const first = enqueue(async () => {
      order.push("start-a");
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      order.push("end-a");
      return "a";
    });
    const second = enqueue(async () => {
      order.push("b");
      return "b";
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.deepEqual(order, ["start-a"]);
    release();
    assert.deepEqual(await Promise.all([first, second]), ["a", "b"]);
    assert.deepEqual(order, ["start-a", "end-a", "b"]);
  });
});
