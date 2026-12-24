import test from "node:test";
import assert from "node:assert/strict";
import { cataloguesForProductType, templateAppearsInCatalogue } from "../catalogue";

test("one INVITATION DesignTemplate appears in invitation catalogue and CeleMarket", () => {
  const catalogues = cataloguesForProductType("INVITATION");
  assert.deepEqual(catalogues, ["invitation_catalogue", "celemarket_digital"]);
  assert.equal(
    templateAppearsInCatalogue({
      productType: "INVITATION",
      lifecycleStatus: "PUBLISHED",
      isActive: true,
      catalogue: "invitation_catalogue",
    }),
    true
  );
  assert.equal(
    templateAppearsInCatalogue({
      productType: "INVITATION",
      lifecycleStatus: "PUBLISHED",
      isActive: true,
      catalogue: "celemarket_digital",
    }),
    true
  );
  assert.equal(
    templateAppearsInCatalogue({
      productType: "INVITATION",
      lifecycleStatus: "PUBLISHED",
      isActive: true,
      catalogue: "ticket_catalogue",
    }),
    false
  );
});

test("one TICKET DesignTemplate appears in ticket catalogue and CeleMarket", () => {
  const catalogues = cataloguesForProductType("TICKET");
  assert.deepEqual(catalogues, ["ticket_catalogue", "celemarket_digital"]);
  assert.equal(
    templateAppearsInCatalogue({
      productType: "TICKET",
      lifecycleStatus: "PUBLISHED",
      isActive: true,
      catalogue: "ticket_catalogue",
    }),
    true
  );
  assert.equal(
    templateAppearsInCatalogue({
      productType: "TICKET",
      lifecycleStatus: "DRAFT",
      isActive: true,
      catalogue: "ticket_catalogue",
    }),
    false
  );
});
