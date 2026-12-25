import test from "node:test";
import assert from "node:assert/strict";
import { validateCreatorTemplate } from "../validation";
import { containsExecutableMarkup } from "../sanitize";
import { parseCreatorUsername } from "../username";
import type { TemplateCanvas } from "@/types/template-engine";

const canvas: TemplateCanvas = { width: 1080, height: 1350, background: "#0b1d1a" };

test("publish validation requires metadata, rights, and safe blocks", () => {
  const issues = validateCreatorTemplate({
    name: "Ab",
    category: "",
    style: "",
    productType: "INVITATION",
    licenseType: "PREMIUM",
    priceMinor: 0,
    canvas,
    blocks: [],
    rightsConfirmed: false,
  });
  const codes = issues.map((issue) => issue.code);
  assert.ok(codes.includes("name_required"));
  assert.ok(codes.includes("category_required"));
  assert.ok(codes.includes("rights_confirmation"));
  assert.ok(codes.includes("price_required"));
  assert.ok(codes.includes("blocks"));
});

test("XSS-like markup is rejected", () => {
  assert.equal(containsExecutableMarkup('<script>alert(1)</script>'), true);
  assert.equal(containsExecutableMarkup("Celebrate with us"), false);
});

test("creator usernames reject reserved handles", () => {
  assert.equal(parseCreatorUsername("ok.studio").ok, true);
  assert.equal(parseCreatorUsername("admin").ok, false);
  assert.equal(parseCreatorUsername("AB").ok, false);
});
