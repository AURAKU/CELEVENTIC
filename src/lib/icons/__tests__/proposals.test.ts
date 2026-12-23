import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  CELEPOCKET_VARIANT_IDS,
  FOUNDATION_PROPOSAL_IDS,
  ICON_PROPOSALS,
  getIconProposal,
  proposalSilhouette,
  renderProposalSvg,
} from "@/lib/icons/proposals";
import { CELEVENTIC_ICONS, iconSilhouette } from "@/lib/icons/registry";

test("icon proposals are complete and distinct from each other", () => {
  assert.equal(FOUNDATION_PROPOSAL_IDS.length, 5);
  assert.equal(CELEPOCKET_VARIANT_IDS.length, 3);
  assert.ok(ICON_PROPOSALS.length >= 7);

  const silhouettes = new Set<string>();
  for (const id of FOUNDATION_PROPOSAL_IDS) {
    const proposal = getIconProposal(id);
    assert.ok(proposal.definition.marks.length > 0, id);
    assert.match(proposal.accent, /^#[0-9A-Fa-f]{6}$/, id);
    const signature = proposalSilhouette(id);
    assert.ok(!silhouettes.has(signature), `duplicate proposal silhouette ${id}`);
    silhouettes.add(signature);
    const svg = renderProposalSvg(id, 24);
    assert.match(svg, /Founder review|original icon proposal/i);
    assert.match(svg, /aria-label=/);
  }
});

test("proposals change silhouettes versus current production icons", () => {
  for (const id of FOUNDATION_PROPOSAL_IDS) {
    const proposal = getIconProposal(id);
    if (!proposal.currentIconId) continue;
    const current = iconSilhouette(proposal.currentIconId);
    const next = proposalSilhouette(id);
    assert.notEqual(current, next, `${id} must differ from ${proposal.currentIconId}`);
    assert.ok(CELEVENTIC_ICONS[proposal.currentIconId], proposal.currentIconId);
  }
});

test("CelePocket variants share outline silhouette for outline mode only", () => {
  const outline = proposalSilhouette("celepocket-outline");
  const coloredSvg = renderProposalSvg("celepocket-colored", 48);
  const glassSvg = renderProposalSvg("celepocket-glass", 48);
  assert.match(coloredSvg, /2563EB|#3B82F6/);
  assert.match(glassSvg, /linearGradient|glass|cpg-head|#38BDF8|#7DD3FC/);
  assert.ok(outline.includes("p:") || outline.includes("r:"));
});

test("proposal SVG files exist under design/icons/proposals", () => {
  const dir = path.join(process.cwd(), "design/icons/proposals");
  for (const proposal of ICON_PROPOSALS) {
    const file = path.join(dir, `${proposal.id}.svg`);
    assert.ok(fs.existsSync(file), file);
    const body = fs.readFileSync(file, "utf8");
    assert.match(body, /<svg /);
    assert.ok(!body.includes("emoji"));
  }
});
