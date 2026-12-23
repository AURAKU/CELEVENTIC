import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LegalContentRenderer } from "@/components/legal/legal-content-renderer";

describe("LegalContentRenderer", () => {
  it("renders CMS markdown links that share a heading block", () => {
    const html = renderToStaticMarkup(
      createElement(LegalContentRenderer, {
        content:
          "## Your Rights\nExercise rights via [Data Rights](/legal/data-rights) or Dashboard → [Privacy Center](/dashboard/privacy-center).",
      })
    );
    assert.match(html, /href="\/legal\/data-rights"/);
    assert.match(html, />Data Rights</);
    assert.match(html, /href="\/dashboard\/privacy-center"/);
    assert.doesNotMatch(html, /\[Data Rights\]\(\/legal\/data-rights\)/);
  });
});
