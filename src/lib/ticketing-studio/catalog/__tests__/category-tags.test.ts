import assert from "node:assert/strict";
import test from "node:test";
import {
  listDiscoverableCategories,
  listPremiumTemplates,
  queryPremiumTemplates,
  templateCategoryTags,
  templateMatchesCategory,
} from "@/lib/ticketing-studio/catalog";

test("published templates expose multi-category tags without duplicating records", () => {
  const templates = listPremiumTemplates().filter((t) => t.publication === "published");
  assert.equal(templates.length, 70);
  const elite = templates.find((t) => t.id === "elite-ivory-salon");
  assert.ok(elite);
  const tags = templateCategoryTags(elite!);
  assert.ok(tags.includes(elite!.category));
  assert.ok(tags.length >= 2);
  assert.equal(new Set(tags).size, tags.length);
});

test("category filter matches primary or discovery tags", () => {
  const fashion = queryPremiumTemplates({ category: "Fashion", publication: "published", limit: 12, page: 1 });
  assert.ok(fashion.total > 0);
  for (const item of fashion.items) {
    assert.ok(templateMatchesCategory(item, "Fashion"));
  }
  const discoverable = listDiscoverableCategories(listPremiumTemplates());
  assert.ok(discoverable.includes("Concert"));
  assert.ok(discoverable.includes("Fashion"));
  assert.ok(discoverable.includes("Religious"));
});
