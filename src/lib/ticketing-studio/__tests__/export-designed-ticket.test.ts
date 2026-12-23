import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import { buildDesignedTicketPdf, exportFilename } from "@/lib/ticketing-studio/export-designed-ticket";

/** Minimal valid 1×1 PNG */
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

test("designed ticket PDF wraps PNG at portrait dimensions", async () => {
  const bytes = await buildDesignedTicketPdf(new Uint8Array(TINY_PNG), {
    templateId: "elite-ivory-salon",
    title: "Ivory Salon",
    format: "portrait",
    serial: "DEMO-PREVIEW-NOT-VALID",
    demo: true,
  });
  assert.ok(bytes.byteLength > 100);
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 1);
  const page = doc.getPage(0);
  const { width, height } = page.getSize();
  assert.equal(width, 720);
  assert.equal(height, 1280);
  assert.equal(exportFilename({ templateId: "elite-ivory-salon", title: "x", format: "portrait", demo: true }, "pdf"), "celeventic-demo-elite-ivory-salon-portrait.pdf");
});
