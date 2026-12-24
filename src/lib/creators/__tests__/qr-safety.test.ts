import test from "node:test";
import assert from "node:assert/strict";
import { validateCreatorQrSafety } from "../qr-safety";
import type { TemplateBlock, TemplateCanvas } from "@/types/template-engine";

const canvas: TemplateCanvas = { width: 800, height: 400, background: "#ffffff" };

function qr(partial: Partial<TemplateBlock> = {}): TemplateBlock {
  return {
    id: "qr1",
    type: "qr",
    key: "qr",
    x: 40,
    y: 40,
    size: 120,
    color: "#111111",
    locked: true,
    content: "celeventic:preview:template",
    ...partial,
  };
}

test("ticket templates require a QR placement", () => {
  const issues = validateCreatorQrSafety({ productType: "TICKET", canvas, blocks: [] });
  assert.ok(issues.some((issue) => issue.code === "qr_required"));
});

test("creators cannot substitute an admission payload", () => {
  const issues = validateCreatorQrSafety({
    productType: "TICKET",
    canvas,
    blocks: [qr({ content: "https://evil.example/ticket-token=abc" })],
  });
  assert.ok(issues.some((issue) => issue.code === "qr_payload_locked"));
});

test("quiet zone and contrast validators fire", () => {
  const edge = validateCreatorQrSafety({
    productType: "TICKET",
    canvas,
    blocks: [qr({ x: 0, y: 0, size: 120 })],
  });
  assert.ok(edge.some((issue) => issue.code === "qr_quiet_zone"));

  const contrast = validateCreatorQrSafety({
    productType: "TICKET",
    canvas: { ...canvas, background: "#101010" },
    blocks: [qr({ color: "#111111" })],
  });
  assert.ok(contrast.some((issue) => issue.code === "qr_contrast"));
});

test("invitation templates may omit QR", () => {
  const issues = validateCreatorQrSafety({
    productType: "INVITATION",
    canvas,
    blocks: [{ id: "t", type: "text", key: "title", x: 10, y: 10, content: "Hello" }],
  });
  assert.equal(issues.length, 0);
});
