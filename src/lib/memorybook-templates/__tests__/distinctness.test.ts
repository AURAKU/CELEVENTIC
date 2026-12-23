import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pageNumberMap } from "@/lib/memorybook-templates/document";
import {
  MEMORYBOOK_CATALOGUE_STATUS,
  MEMORYBOOK_TEMPLATES,
  REQUIRED_READING_EXPERIENCES,
  materializeTemplate,
} from "@/lib/memorybook-templates/catalogue";
import { PAGE_TYPES } from "@/lib/memorybook-templates/types";

describe("memorybook template distinctness", () => {
  it("keeps the catalogue in review", () => {
    assert.equal(MEMORYBOOK_CATALOGUE_STATUS, "review");
    assert.notEqual(MEMORYBOOK_CATALOGUE_STATUS, "published-signature");
    assert.ok(MEMORYBOOK_TEMPLATES.length >= 10);
    for (const template of MEMORYBOOK_TEMPLATES) {
      assert.equal(template.catalogueStatus, "review");
      assert.equal(template.document.status, "DRAFT");
    }
  });

  it("gives every template its own reading experience and cover structure", () => {
    const experiences = MEMORYBOOK_TEMPLATES.map((template) => template.readingExperience);
    const covers = MEMORYBOOK_TEMPLATES.map((template) => template.coverStructure);
    const ids = MEMORYBOOK_TEMPLATES.map((template) => template.id);
    assert.equal(new Set(experiences).size, experiences.length);
    assert.equal(new Set(covers).size, covers.length);
    assert.equal(new Set(ids).size, ids.length);
    for (const required of REQUIRED_READING_EXPERIENCES) {
      assert.ok(experiences.includes(required), required);
    }
    for (const template of MEMORYBOOK_TEMPLATES) {
      const doc = materializeTemplate(template.id);
      assert.ok(doc);
      assert.equal(doc.readingExperience, template.readingExperience);
      assert.equal(doc.designTokensJson.coverStructure, template.coverStructure);
      assert.equal(doc.designTokensJson.templateId, template.id);
    }
  });

  it("does not recolor one composition", () => {
    const signatures = MEMORYBOOK_TEMPLATES.map((template) => {
      const tokens = template.document.designTokensJson;
      const body = tokens.masters.find((item) => item.layout.showPageNumber);
      return [
        template.document.format,
        template.document.widthMm,
        template.document.heightMm,
        tokens.displayFont,
        tokens.bodyFont,
        tokens.headingSizePt,
        tokens.trackingEm,
        tokens.pageNumberStyle,
        tokens.paper,
        tokens.ink,
        tokens.accent,
        tokens.coverPaper,
        body?.layout.columns,
        body?.layout.decorations.map((item) => item.kind).join("+"),
        body?.layout.align,
      ].join("|");
    });
    assert.equal(new Set(signatures).size, signatures.length);
    const sizes = MEMORYBOOK_TEMPLATES.map(
      (template) => `${template.document.format}:${template.document.widthMm}x${template.document.heightMm}`
    );
    assert.equal(new Set(sizes).size, sizes.length);
  });

  it("covers every funeral page type and both covers", () => {
    const used = new Set<string>();
    for (const template of MEMORYBOOK_TEMPLATES) {
      const doc = materializeTemplate(template.id);
      assert.ok(doc);
      assert.ok(doc.pages.some((page) => page.pageType === "COVER"));
      assert.ok(doc.pages.some((page) => page.pageType === "BACK_COVER"));
      for (const page of doc.pages) used.add(page.pageType);
    }
    for (const pageType of PAGE_TYPES) assert.ok(used.has(pageType), pageType);
  });

  it("offers slideshow only on the manual book, and numbers skip both covers", () => {
    const slideshows = MEMORYBOOK_TEMPLATES.filter((template) => template.document.accessPolicyJson.slideshow);
    assert.deepEqual(
      slideshows.map((template) => template.readingExperience),
      ["manual-slideshow"]
    );
    const doc = materializeTemplate("linen-signature");
    assert.ok(doc);
    const numbers = pageNumberMap(doc);
    const cover = doc.pages.find((page) => page.pageType === "COVER");
    const back = doc.pages.find((page) => page.pageType === "BACK_COVER");
    assert.ok(cover && back);
    assert.equal(numbers[cover.id], null);
    assert.equal(numbers[back.id], null);
    const firstNumbered = doc.pages.find((page) => numbers[page.id]);
    assert.equal(firstNumbered && numbers[firstNumbered.id], "1");
  });
});
