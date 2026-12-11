import test from "node:test";
import assert from "node:assert/strict";
import { assertCampaignSalesEntitlement, writeIssuanceEntitled } from "../sales-activation";

test("sales require package capacity or authorized entitlement", () => {
  assert.doesNotThrow(() =>
    assertCampaignSalesEntitlement({
      packageTicketLimit: 100,
      eligibilityJson: "{}",
      soldCount: 0,
    })
  );
  const entitled = writeIssuanceEntitled("{}", true);
  assert.doesNotThrow(() =>
    assertCampaignSalesEntitlement({
      packageTicketLimit: null,
      eligibilityJson: entitled,
      soldCount: 0,
    })
  );
  assert.throws(
    () =>
      assertCampaignSalesEntitlement({
        packageTicketLimit: null,
        eligibilityJson: "{}",
        soldCount: 0,
      }),
    /Issuance allowance required/
  );
  assert.doesNotThrow(() =>
    assertCampaignSalesEntitlement({
      packageTicketLimit: null,
      eligibilityJson: "{}",
      soldCount: 3,
    })
  );
});