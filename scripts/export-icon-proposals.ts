/**
 * Writes founder-review SVG files. Does not touch production CELEVENTIC_ICONS.
 */
import fs from "node:fs";
import path from "node:path";
import {
  CELEMARKET_PROPOSAL_IDS,
  CORRECTION_PROPOSAL_IDS,
  ICON_PROPOSALS,
  renderProposalAdaptiveSvg,
  renderProposalMonoSvg,
  renderProposalSvg,
} from "../src/lib/icons/proposals";

const dir = path.join(process.cwd(), "design/icons/proposals");
fs.mkdirSync(dir, { recursive: true });

for (const proposal of ICON_PROPOSALS) {
  fs.writeFileSync(path.join(dir, `${proposal.id}.svg`), renderProposalSvg(proposal.id, 24));
}

for (const id of CORRECTION_PROPOSAL_IDS) {
  fs.writeFileSync(path.join(dir, `${id}.mono.svg`), renderProposalMonoSvg(id, 24));
  fs.writeFileSync(path.join(dir, `${id}.adaptive.svg`), renderProposalAdaptiveSvg(id));
}

for (const id of CELEMARKET_PROPOSAL_IDS) {
  fs.writeFileSync(path.join(dir, `${id}.mono.svg`), renderProposalMonoSvg(id, 24));
  fs.writeFileSync(path.join(dir, `${id}.adaptive.svg`), renderProposalAdaptiveSvg(id));
  const dark = renderProposalSvg(id, 24).replace('color="#B45309"', 'color="#FBBF24"');
  fs.writeFileSync(
    path.join(dir, `${id}.dark.svg`),
    dark.replace("<svg ", '<svg style="background:#0F172A" ')
  );
}

console.log(`Wrote ${ICON_PROPOSALS.length} proposal SVGs and ${CORRECTION_PROPOSAL_IDS.length} mono/adaptive pairs.`);
