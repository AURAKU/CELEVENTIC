/**
 * Writes CeleMarket founder-review icon assets only.
 * Does not rewrite CeleMe / CelePocket / CelePay proposal files.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import {
  CELEMARKET_PROPOSAL_IDS,
  renderProposalAdaptiveSvg,
  renderProposalMonoSvg,
  renderProposalSvg,
} from "../src/lib/icons/proposals";

async function main() {
  const dir = path.join(process.cwd(), "design/icons/proposals");
  fs.mkdirSync(dir, { recursive: true });
  for (const id of CELEMARKET_PROPOSAL_IDS) {
    const svg = renderProposalSvg(id, 24);
    fs.writeFileSync(path.join(dir, `${id}.svg`), svg);
    fs.writeFileSync(path.join(dir, `${id}.mono.svg`), renderProposalMonoSvg(id, 24));
    fs.writeFileSync(path.join(dir, `${id}.adaptive.svg`), renderProposalAdaptiveSvg(id));
    const dark = svg.replace('color="#B45309"', 'color="#FBBF24"').replace("<svg ", '<svg style="background:#0F172A" ');
    fs.writeFileSync(path.join(dir, `${id}.dark.svg`), dark);
    await sharp(Buffer.from(renderProposalSvg(id, 256))).png().toFile(path.join(dir, `${id}.png`));
  }
  console.log(`Wrote ${CELEMARKET_PROPOSAL_IDS.length} CeleMarket proposal sets.`);
}

void main();
