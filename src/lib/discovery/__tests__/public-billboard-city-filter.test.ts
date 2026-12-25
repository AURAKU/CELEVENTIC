import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { GUEST_ZERO_CATALOG_ADDITIONS } from "@/lib/celeventic-guide/guest-catalog";
import { EXTRA_TRANSLATIONS } from "@/lib/i18n/extra-translations";
import { ZH_MESSAGES } from "@/lib/i18n/zh-messages";

function source(relativeFromThisFile: string) {
  return readFileSync(new URL(relativeFromThisFile, import.meta.url), "utf8");
}

function extra(namespace: string, key: string) {
  const row = EXTRA_TRANSLATIONS.find((item) => item.namespace === namespace && item.key === key);
  assert.ok(row, `missing ${namespace}.${key}`);
  return row!;
}

describe("public billboard CITY filter", () => {
  it("does not render a dedicated CITY field on /discover #public-events", () => {
    const client = source("../../../app/discover/discover-events-client.tsx");
    assert.match(client, /id="public-events"/);
    assert.match(client, /id="billboard-search"/);
    assert.match(client, /discover\.search_placeholder/);
    assert.match(client, /discover\.when_upcoming/);
    assert.match(client, /discover\.when_any/);
    assert.match(client, /discover\.on_date/);
    assert.equal(client.includes("billboard-city"), false);
    assert.equal(client.includes("billboard-cities"), false);
    assert.equal(client.includes("cityInput"), false);
    assert.equal(client.includes("discover.city_label"), false);
    assert.equal(client.includes("discover.city_placeholder"), false);
    assert.equal(client.includes('params.set("city"'), false);
    assert.equal(client.includes("params.get(\"city\")"), false);
  });

  it("keeps API city support unused by the billboard UI", () => {
    const route = source("../../../app/api/discovery/route.ts");
    const service = source("../../../services/discovery/discovery.service.ts");
    assert.match(route, /city:\s*params\.get\("city"\)/);
    assert.match(service, /filters\.city\?\.trim\(\)/);
  });

  it("stops documenting a live CITY filter in Guide EN/FR/zh", () => {
    const article = GUEST_ZERO_CATALOG_ADDITIONS.find((entry) => entry.slug === "find-public-events");
    assert.ok(article);
    assert.match(article!.body ?? "", /title, place, or detail/);
    assert.equal((article!.body ?? "").includes("title or city"), false);
    assert.equal(article!.steps[1]?.title, "Search the board");
    assert.match(article!.steps[1]?.body ?? "", /search field above the board/);
    assert.equal((article!.steps[1]?.body ?? "").includes("city field"), false);

    const body = extra("guest_article", "find_public_events_body");
    assert.equal(body.enValue, article!.body);
    assert.equal(body.enValue.includes("title or city"), false);
    assert.equal(body.frValue.includes("titre ou ville"), false);
    assert.equal(ZH_MESSAGES["guest_article.find_public_events_body"]?.includes("标题或城市"), false);

    const stepTitle = extra("guest_article", "find_public_events_step2_title");
    const stepBody = extra("guest_article", "find_public_events_step2_body");
    assert.equal(stepTitle.enValue, article!.steps[1]?.title);
    assert.equal(stepBody.enValue, article!.steps[1]?.body);
    assert.equal(stepTitle.frValue.includes("ville"), false);
    assert.equal(stepBody.frValue.includes("ville"), false);
    assert.equal(ZH_MESSAGES["guest_article.find_public_events_step2_title"]?.includes("城市"), false);
    assert.equal(ZH_MESSAGES["guest_article.find_public_events_step2_body"]?.includes("城市"), false);
  });
});
