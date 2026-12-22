/**
 * Capture side-by-side creative comparison boards for Atelier flagships.
 * Requires a live server (default http://127.0.0.1:3000).
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.CREATIVE_BASE_URL || "http://127.0.0.1:3000";
const OUT = path.resolve("artifacts/ticketing-creative/pack/comparisons");
const REFS = path.resolve("design/ticketing-creative/references");

const FLAGSHIPS = [
  { id: "atelier-headliner-billboard", ref: "warner-concert-tickets-mockup.png", title: "Headliner Billboard" },
  { id: "atelier-type-riot", ref: "warner-concert-tickets-mockup.png", title: "Type Riot" },
  { id: "atelier-premiere-strip", ref: "physical-stub-stack.jpg", title: "Premiere Strip" },
  { id: "atelier-match-collectible", ref: "stadium-matchday.jpg", title: "Match Collectible" },
  { id: "atelier-race-lane", ref: "stadium-matchday.jpg", title: "Race Lane" },
  { id: "atelier-editorial-vip", ref: "fashion-editorial.jpg", title: "Editorial VIP" },
  { id: "atelier-runway-minimal", ref: "fashion-editorial.jpg", title: "Runway Minimal" },
  { id: "atelier-ankara-field", ref: "physical-stub-stack.jpg", title: "Ankara Field" },
  { id: "atelier-carnival-ink", ref: "physical-stub-stack.jpg", title: "Carnival Ink" },
  { id: "atelier-delegate-grid", ref: "conference-badge-scene.jpg", title: "Delegate Grid" },
  { id: "atelier-vinyl-retro", ref: "warner-concert-tickets-mockup.png", title: "Vinyl Retro" },
  { id: "atelier-gallery-slash", ref: "gallery-white-cube.jpg", title: "Gallery Slash" },
];

fs.mkdirSync(OUT, { recursive: true });

async function dismissCookies(page) {
  for (const label of ["Essential Only", "Accept All", "Accept"]) {
    const btn = page.getByRole("button", { name: label });
    if (await btn.count()) {
      await btn.first().click({ timeout: 2000 }).catch(() => {});
      break;
    }
  }
}

/** Wait until ticket face media (artwork + design-preview QR) has finished decoding. */
async function waitForTicketMedia(page) {
  await page.waitForSelector("[data-ticket-canvas]", { timeout: 60000 });
  await page.waitForFunction(() => {
    const root = document.querySelector("[data-ticket-canvas]");
    if (!root) return false;
    const images = Array.from(root.querySelectorAll("img"));
    if (!images.length) return false;
    return images.every((img) => img.complete && img.naturalWidth > 0);
  }, { timeout: 90000 });
  await page.waitForTimeout(400);
}

async function main() {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
  const index = [];

  for (const item of FLAGSHIPS) {
    const dir = path.join(OUT, item.id);
    fs.mkdirSync(dir, { recursive: true });

    const refSrc = path.join(REFS, item.ref);
    if (fs.existsSync(refSrc)) fs.copyFileSync(refSrc, path.join(dir, "01-visual-inspiration" + path.extname(refSrc)));

    await page.goto(`${BASE}/tickets/catalogue?collectionId=atelier&format=landscape`, {
      waitUntil: "networkidle",
      timeout: 90000,
    });
    await dismissCookies(page);
    await page.waitForTimeout(1500);
    // Catalogue thumb for this template — full page crop for now
    await page.screenshot({ path: path.join(dir, "03-catalogue-thumbnail-context.png"), fullPage: false });

    await page.goto(`${BASE}/tickets/catalogue/preview/${item.id}?format=landscape`, {
      waitUntil: "networkidle",
      timeout: 90000,
    });
    await dismissCookies(page);
    await waitForTicketMedia(page);
    await page.screenshot({ path: path.join(dir, "04-working-digital-preview.png"), fullPage: true });

    const canvas = page.locator("[data-ticket-canvas]").first();
    if (await canvas.count()) {
      await canvas.screenshot({ path: path.join(dir, "02-original-proposed-ticket.png") });
    }

    // Honest gap: catalogue demo is NOT an issued guest ticket. Keep a labeled placeholder note file.
    fs.writeFileSync(
      path.join(dir, "06-guest-facing-ticket.README.txt"),
      "BLOCKED: Authenticated issued guest-facing ticket evidence not captured in this pass.\nDo not treat 04-working-digital-preview.png as issued guest evidence.\n",
    );

    const pngBtn = page.getByRole("button", { name: /Download image/i });
    if (await pngBtn.count()) {
      await page.screenshot({ path: path.join(dir, "07-export-controls.png"), fullPage: false });
    }

    // Studio path — record login gate honestly; do not claim authenticated customization.
    await page.goto(`${BASE}/dashboard/ticketing/studio?template=${encodeURIComponent(item.id)}&format=landscape`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await dismissCookies(page);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(dir, "05-studio-path-or-login-gate.png"), fullPage: false });
    fs.writeFileSync(
      path.join(dir, "05-studio-customization.README.txt"),
      "BLOCKED: Authenticated Studio customization evidence incomplete when this capture hits the login gate.\n",
    );

    index.push({
      id: item.id,
      title: item.title,
      inspiration: item.ref,
      folder: `comparisons/${item.id}`,
      founderApproval: false,
      creativeAcceptance: false,
      note: "Rendering-corrected preview only. Creative acceptance withheld. Guest/Studio issued workflows remain blockers.",
    });
    console.log("captured", item.id);
  }

  fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify({ base: BASE, capturedAt: new Date().toISOString(), items: index }, null, 2));
  await browser.close();
  console.log("done", OUT);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
