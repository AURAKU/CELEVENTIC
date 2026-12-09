import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { personalizeText } from "@/lib/template-variables";
import {
  LOCKED_TICKET_FIELDS,
  QR_MIN_SIZE,
  TICKET_FORMATS,
  TICKET_PRODUCT_TYPE,
  TICKET_TEMPLATES,
  alignBlock,
  changeFormat,
  createTicketSnapshot,
  historyInit,
  historyPush,
  historyRedo,
  historyUndo,
  paginateItems,
  patchBlock,
  readTicketDesignDocument,
  recordVersion,
  resizeBlock,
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
  });
});
