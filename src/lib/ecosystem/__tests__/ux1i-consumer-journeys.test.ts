import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildAppLauncherItems } from "../app-launcher";
import { ECOSYSTEM_PRODUCTS } from "../brand-registry";
import { DISCOVER_CATALOG, YOU_HUB_LINKS } from "../shell-catalog";
import { MOBILE_TAB_ROUTES } from "../../../../packages/contracts/src/navigation";

describe("UX-1I authenticated consumer journey contracts", () => {
  it("launcher exposes navigable CeleMe, CelePay and CelePocket routes", () => {
    const items = buildAppLauncherItems({
      NODE_ENV: "development",
      NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET: "true",
    });
    const celeme = items.find((i) => i.id === "celeme");
    const wallet = items.find((i) => i.id === "celewallet");
    const pocket = items.find((i) => i.id === "celeai");
    assert.ok(celeme?.navigable);
    assert.ok(celeme?.href.includes("/dashboard/messages"));
    assert.equal(wallet, undefined);
    assert.ok(pocket?.navigable, "CelePocket route must open (gated UI, not dead tile)");
    assert.equal(pocket?.href, "/dashboard/celepocket");
    const pay = items.find((i) => i.id === "celepay");
    assert.ok(pay?.navigable);
    assert.equal(pay?.href, "/dashboard/celepay");
  });

  it("brand registry points CelePocket and CelePay at honesty routes", () => {
    const pocket = ECOSYSTEM_PRODUCTS.find((p) => p.id === "celeai");
    const pay = ECOSYSTEM_PRODUCTS.find((p) => p.id === "celepay");
    assert.equal(pocket?.primaryRoute, "/dashboard/celepocket");
    assert.equal(pay?.primaryRoute, "/dashboard/celepay");
  });

  it("Discover + You hub destinations are real paths", () => {
    for (const tile of [...DISCOVER_CATALOG, ...YOU_HUB_LINKS]) {
      assert.ok(tile.webPath.startsWith("/"), tile.id);
      assert.ok(!/coming.?soon|placeholder|#todo/i.test(tile.webPath), tile.id);
    }
  });

  it("native tab contracts mirror the five-tab consumer shell", () => {
    assert.deepEqual(
      MOBILE_TAB_ROUTES.map((t) => t.key),
      ["home", "discover", "scan", "messages", "you"]
    );
    assert.ok(
      MOBILE_TAB_ROUTES.every((t) => t.webPath.startsWith("/dashboard") || t.webPath === "/dashboard")
    );
  });
});
