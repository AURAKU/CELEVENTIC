import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getEcosystemProduct } from "../brand-registry";
import { ECOSYSTEM_CAPABILITIES } from "../capability-matrix";
import { PRODUCT_BOUNDARIES } from "../product-boundaries";
import { CORRECTION_PROPOSAL_IDS, getIconProposal } from "@/lib/icons/proposals";
import { CELEVENTIC_ICONS } from "@/lib/icons/registry";

describe("founder vision correction — CeleMe messenger and CelePocket intelligence", () => {
  it("positions CeleMe as messenger and CelePocket as personal intelligence", () => {
    assert.equal(PRODUCT_BOUNDARIES.celeme.role, "messenger");
    assert.equal(PRODUCT_BOUNDARIES.celepocket.role, "personal_intelligence");
    assert.match(getEcosystemProduct("celeme").description, /messenger/i);
    assert.match(getEcosystemProduct("celeme").description, /End-to-end encryption is not claimed/);
  });

  it("does not claim E2E and keeps calling on an external media path", () => {
    const messages = ECOSYSTEM_CAPABILITIES.find((row) => row.id === "me-messages");
    const calls = ECOSYSTEM_CAPABILITIES.find((row) => row.id === "me-calls");
    const e2e = ECOSYSTEM_CAPABILITIES.find((row) => row.id === "me-e2e");
    assert.equal(messages?.lane, "IMPLEMENTED_VERIFIED");
    assert.equal(calls?.lane, "BLOCKED_EXTERNAL");
    assert.equal(e2e?.lane, "NOT_IMPLEMENTED");
    assert.match(messages?.note ?? "", /not claimed/i);
  });

  it("keeps CeleMe and CelePocket review icons off production and away from identity/calendar marks", () => {
    for (const id of CORRECTION_PROPOSAL_IDS.filter((item) => item.startsWith("celeme-") || item.startsWith("celepocket-"))) {
      assert.ok(!(id in CELEVENTIC_ICONS), id);
      assert.doesNotMatch(id, /portrait|organizer|bookmark|calendar|sparkle/);
      const brief = getIconProposal(id).brief.toLowerCase();
      assert.match(brief, /messag|connect|companion|aura|presence|relay|thread|awareness/);
    }
    assert.deepEqual(
      CORRECTION_PROPOSAL_IDS.filter((id) => id.startsWith("celeme-")),
      ["celeme-thread", "celeme-relay", "celeme-presence"]
    );
    assert.deepEqual(
      CORRECTION_PROPOSAL_IDS.filter((id) => id.startsWith("celepocket-")),
      ["celepocket-companion", "celepocket-aura", "celepocket-presence"]
    );
  });
});
