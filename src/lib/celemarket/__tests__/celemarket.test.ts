import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  CELEMARKET_HONESTY,
  celemarketPlaceholdersMatch,
  resolveCeleMarketPath,
  workspaceSectionsFor,
} from "@/lib/ecosystem/celemarket-identity";
import {
  addCartLine,
  allocateCartByMerchant,
  canChargeGroupBuy,
  createRfq,
  evaluateGroupBuy,
  pledgeGroupBuy,
  setAccountRoles,
} from "@/lib/celemarket/domain";
import { createEmptyCeleMarketStore, createFileCeleMarketStore } from "@/lib/celemarket/store";
import { CELEMARKET_TRANSLATIONS, CELEMARKET_ZH } from "@/lib/celemarket/translations";
import {
  CELEMARKET_PROPOSAL_IDS,
  getIconProposal,
  proposalSilhouette,
} from "@/lib/icons/proposals";
import { CELEVENTIC_ICONS } from "@/lib/icons/registry";
import { CELEYOU_MARK_FOUNDER_LOCKED } from "@/lib/digital-business-card/brand-lock";
import { interpretLocalCommand } from "@/services/celepocket/local-command";

describe("CeleMarket identity and honesty", () => {
  it("keeps EN/FR/zh copy and does not claim live money", () => {
    assert.equal(celemarketPlaceholdersMatch(), true);
    assert.equal(CELEMARKET_HONESTY.liveMoney, false);
    assert.equal(CELEMARKET_HONESTY.escrow, false);
    assert.equal(CELEMARKET_HONESTY.liveStreaming, false);
    assert.equal(CELEMARKET_HONESTY.fabricatedStock, false);
    assert.equal(CELEMARKET_HONESTY.payrollLive, false);
    assert.equal(CELEYOU_MARK_FOUNDER_LOCKED, true);
  });

  it("preserves marketplace and CeleBusiness aliases", () => {
    assert.equal(resolveCeleMarketPath("/dashboard/marketplace"), "/celemarket");
    assert.equal(resolveCeleMarketPath("/dashboard/celebusiness?from=legacy"), "/dashboard/celemarket?from=legacy");
    assert.equal(resolveCeleMarketPath("/marketplace"), "/marketplace");
    assert.equal(resolveCeleMarketPath("/shop"), "/shop");
  });

  it("configures workspace sections by business type", () => {
    assert.ok(workspaceSectionsFor("retailer").includes("inventory"));
    assert.ok(workspaceSectionsFor("venue").includes("reservations"));
    assert.ok(workspaceSectionsFor("wholesaler").includes("rfq"));
    assert.equal(workspaceSectionsFor("service").includes("payroll"), false);
  });

  it("ships matching translation keys", () => {
    for (const row of CELEMARKET_TRANSLATIONS) {
      const key = `${row.namespace}.${row.key}`;
      assert.ok(CELEMARKET_ZH[key], key);
    }
  });
});

describe("CeleMarket cart, wholesale, and group buy", () => {
  it("allocates a multi-merchant cart without mixing checkout owners", () => {
    const data = createEmptyCeleMarketStore();
    addCartLine(data, "buyer-1", {
      kind: "retail",
      merchantKey: "store-a",
      merchantName: "Store A",
      title: "Linen",
      quantity: 2,
      unitPriceMinor: 1500,
      currency: "GHS",
      productId: "p1",
      href: "/shop/products/p1",
      checkoutOwner: "commerce_unpaid_order",
    });
    addCartLine(data, "buyer-1", {
      kind: "hardware",
      merchantKey: "celeyou-official",
      merchantName: "Official CeleYou Store",
      title: "NFC card",
      quantity: 1,
      unitPriceMinor: 8000,
      currency: "GHS",
      hardwareSlug: "nfc-card",
      href: "/celeyou/shop/nfc-card",
      checkoutOwner: "celeyou_hardware",
    });
    const groups = allocateCartByMerchant(data.carts[0]!);
    assert.equal(groups.length, 2);
    assert.equal(groups.find((row) => row.merchantKey === "store-a")?.subtotalMinor, 3000);
    assert.equal(groups.find((row) => row.merchantKey === "celeyou-official")?.checkoutOwner, "celeyou_hardware");
  });

  it("rejects wholesale quantities below MOQ", () => {
    const data = createEmptyCeleMarketStore();
    assert.throws(() =>
      createRfq(data, {
        buyerUserId: "buyer-1",
        merchantId: null,
        productId: null,
        title: "Chairs",
        quantity: 2,
        moq: 10,
        targetPriceMinor: 1000,
        currency: "GHS",
        notes: "",
      })
    );
  });

  it("does not charge a group buy before threshold, deadline, and verified price", () => {
    const data = createEmptyCeleMarketStore();
    data.campaigns.push({
      id: "gb-1",
      merchantId: null,
      title: "Bulk fabric",
      productId: null,
      unitPriceMinor: 2000,
      verifiedPrice: true,
      currency: "GHS",
      thresholdQty: 10,
      deadlineAt: new Date(Date.now() + 86_400_000).toISOString(),
      committedQty: 0,
      status: "OPEN",
      paymentTaken: false,
      createdAt: new Date().toISOString(),
    });
    pledgeGroupBuy(data, "gb-1", "buyer-1", 3);
    const open = evaluateGroupBuy(data.campaigns[0]!);
    assert.equal(canChargeGroupBuy(open), false);
    assert.equal(open.paymentTaken, false);

    data.campaigns[0]!.deadlineAt = new Date(Date.now() - 1000).toISOString();
    data.campaigns[0]!.committedQty = 12;
    data.campaigns[0]!.verifiedPrice = false;
    assert.equal(canChargeGroupBuy(data.campaigns[0]!), false);

    data.campaigns[0]!.verifiedPrice = true;
    assert.equal(canChargeGroupBuy(data.campaigns[0]!), true);
    assert.equal(evaluateGroupBuy(data.campaigns[0]!).paymentTaken, false);
  });

  it("keeps customer role when adding merchant roles", () => {
    const data = createEmptyCeleMarketStore();
    const account = setAccountRoles(data, "user-1", ["merchant", "wholesaler"]);
    assert.deepEqual(account.roles[0], "customer");
    assert.ok(account.roles.includes("merchant"));
  });

  it("persists file-backed state without touching SQLite", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "celemarket-"));
    const store = createFileCeleMarketStore(path.join(dir, "store.json"));
    const data = store.read();
    setAccountRoles(data, "user-2", ["creator"]);
    store.write(data);
    assert.equal(store.read().accounts[0]?.userId, "user-2");
  });
});

describe("CeleMarket icon proposals stay review-only", () => {
  it("adds three original concepts without replacing production icons", () => {
    assert.equal(CELEMARKET_PROPOSAL_IDS.length, 3);
    const silhouettes = new Set<string>();
    for (const id of CELEMARKET_PROPOSAL_IDS) {
      const proposal = getIconProposal(id);
      assert.equal(proposal.id in CELEVENTIC_ICONS, false);
      const signature = proposalSilhouette(id);
      assert.equal(silhouettes.has(signature), false);
      silhouettes.add(signature);
    }
  });

  it("lets CelePocket parse CeleMarket listing and workspace questions locally", () => {
    const listings = interpretLocalCommand("Show CeleMarket listings");
    assert.equal(listings.ok, true);
    if (listings.ok) assert.equal(listings.action.kind, "market_query");
    const workspace = interpretLocalCommand("Show my Business Workspace");
    assert.equal(workspace.ok, true);
    if (workspace.ok) assert.equal(workspace.action.kind, "market_query");
  });
});
