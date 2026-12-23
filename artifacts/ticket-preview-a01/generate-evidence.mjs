/**
 * Assignment 01 evidence pack — representative ticket artwork, exports, recordings.
 * Runs against the verification server (default http://127.0.0.1:3017).
 *
 * PNG/PDF samples use Playwright screenshot of #ticket-artwork + designed export API
 * (html-to-image in headless Chromium is unreliable; production UI still uses it).
 */
import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { PDFDocument } from "pdf-lib";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.ACCEPT_BASE || "http://127.0.0.1:3017";
const OUT = path.join(__dirname, "pack");
const EXPORTS = path.join(OUT, "exports");
const SHOTS = path.join(OUT, "screenshots");
const MOBILE = path.join(OUT, "mobile");
const VIDEO = path.join(OUT, "recordings");

const REPS = [
  { id: "live-neon-pulse", label: "concert", collection: "live" },
  { id: "cinema-premiere-marquee", label: "cinema", collection: "cinema" },
  { id: "arena-matchday", label: "sporting", collection: "arena" },
  { id: "summit-keynote", label: "corporate", collection: "summit" },
  { id: "elite-ivory-salon", label: "luxury-vip", collection: "elite" },
  { id: "festival-lantern-mile", label: "festival", collection: "festival" },
  { id: "gate-day-pass", label: "general-admission", collection: "gate" },
  { id: "elite-noir-crest", label: "elite", collection: "elite" },
];

for (const dir of [EXPORTS, SHOTS, MOBILE, VIDEO]) {
  fs.mkdirSync(dir, { recursive: true });
}

const links = [];
const results = [];

async function dismissCookies(page) {
  const btn = page.locator("button", { hasText: /Essential Only|Accept All/i }).first();
  if (await btn.count()) await btn.click().catch(() => undefined);
}

async function exportDesignedPdf(pngPath, meta, outPdf) {
  const png = fs.readFileSync(pngPath);
  const pngBase64 = `data:image/png;base64,${png.toString("base64")}`;
  const res = await fetch(`${BASE}/api/ticketing/export/designed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pngBase64, meta: { ...meta, demo: true } }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`PDF API ${res.status}: ${text.slice(0, 200)}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outPdf, buf);
  const doc = await PDFDocument.load(buf);
  const page0 = doc.getPage(0);
  return { pages: doc.getPageCount(), size: page0.getSize(), bytes: buf.length };
}

async function captureRep(browser, rep) {
  const url = `${BASE}/tickets/catalogue/preview/${encodeURIComponent(rep.id)}`;
  links.push({
    label: rep.label,
    templateId: rep.id,
    publicPreview: url,
    review: `${BASE}/dev/ticket-preview-review?template=${encodeURIComponent(rep.id)}`,
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    recordVideo: { dir: VIDEO, size: { width: 1280, height: 720 } },
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    try {
      localStorage.setItem("celeventic_cookie_consent", "essential");
      localStorage.setItem("celeventic-cookie-consent", JSON.stringify({ essential: true }));
    } catch {}
  });

  const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForSelector("[data-ticket-guest-experience]", { timeout: 60000 });
  await page.waitForTimeout(800);
  await dismissCookies(page);
  // Wait for reveal to settle so artwork is visible for export crops
  await page.waitForTimeout(1800);

  // Opening / reveal
  const replay = page.getByRole("button", { name: /Replay presentation/i });
  if (await replay.count()) {
    await replay.click();
    await page.waitForTimeout(1800);
  }
  await page.screenshot({
    path: path.join(SHOTS, `${rep.label}-desktop-open.png`),
    fullPage: true,
  });

  const art = page.locator("#ticket-artwork");
  const artPath = path.join(SHOTS, `${rep.label}-artwork.png`);
  const exportPng = path.join(EXPORTS, `${rep.label}-${rep.id}-portrait.png`);
  let pngOk = false;
  if (await art.count()) {
    await art.screenshot({ path: artPath });
    fs.copyFileSync(artPath, exportPng);
    pngOk = fs.statSync(exportPng).size > 1000;
  }

  const admit = page.locator("[data-ticket-qr]").first();
  if (await admit.count()) {
    await admit.screenshot({ path: path.join(SHOTS, `${rep.label}-admission-qr.png`) });
  }

  await page.getByRole("button", { name: /Event info/i }).click().catch(() => undefined);
  await page.waitForTimeout(350);
  await page.screenshot({
    path: path.join(SHOTS, `${rep.label}-event-info.png`),
    fullPage: true,
  });
  await page.getByRole("button", { name: /Ticket front/i }).click().catch(() => undefined);
  await page.waitForTimeout(250);

  await page.getByRole("button", { name: /^Fullscreen$/i }).click().catch(() => undefined);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, `${rep.label}-fullscreen.png`) });
  const exit = page.locator('[data-ticket-action="exit-fullscreen"]');
  if (await exit.count()) await exit.click();
  else await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  let pdfOk = false;
  let pdfMeta = null;
  if (pngOk) {
    try {
      const pdfPath = path.join(EXPORTS, `${rep.label}-${rep.id}-portrait.pdf`);
      pdfMeta = await exportDesignedPdf(
        exportPng,
        {
          templateId: rep.id,
          title: `${rep.label} sample`,
          format: "portrait",
          serial: `A01-${rep.label.toUpperCase()}`,
          holderName: "Ama Mensah",
          eventTitle: `Assignment 01 · ${rep.label}`,
          venue: "Accra Arena",
          ticketClass: "VIP",
        },
        pdfPath
      );
      pdfOk = pdfMeta.bytes > 500;
      results.push({ rep: rep.id, step: "pdf", ...pdfMeta });
    } catch (e) {
      results.push({ rep: rep.id, step: "pdf", error: String(e) });
    }
  }

  // Keep recording a moment of the open state
  await page.waitForTimeout(600);
  await context.close();

  const vids = fs.readdirSync(VIDEO).filter((f) => f.endsWith(".webm") && !f.includes("-opening"));
  const latest = vids
    .map((f) => ({ f, m: fs.statSync(path.join(VIDEO, f)).mtimeMs }))
    .sort((a, b) => b.m - a.m)[0];
  if (latest) {
    const dest = path.join(VIDEO, `${rep.label}-opening.webm`);
    try {
      fs.renameSync(path.join(VIDEO, latest.f), dest);
    } catch {
      fs.copyFileSync(path.join(VIDEO, latest.f), dest);
    }
  }

  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
  });
  const mobile = await mobileCtx.newPage();
  await mobile.addInitScript(() => {
    try {
      localStorage.setItem("celeventic_cookie_consent", "essential");
      localStorage.setItem("celeventic-cookie-consent", JSON.stringify({ essential: true }));
    } catch {}
  });
  await mobile.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
  await mobile.waitForSelector("[data-ticket-guest-experience]", { timeout: 60000 });
  await mobile.waitForTimeout(700);
  await dismissCookies(mobile);
  await mobile.waitForTimeout(1200);
  await mobile.screenshot({
    path: path.join(MOBILE, `${rep.label}-mobile.png`),
    fullPage: true,
  });
  await mobileCtx.close();

  results.push({
    rep: rep.id,
    label: rep.label,
    status: res?.status(),
    pngOk,
    pdfOk,
  });
  console.log("done", rep.id, { pngOk, pdfOk, status: res?.status() });
}

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
for (const rep of REPS) {
  console.log("capturing", rep.id);
  await captureRep(browser, rep);
}

// Locale samples + CJK/FR text in artwork export for luxury VIP
for (const locale of ["zh", "fr"]) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript((loc) => {
    try {
      localStorage.setItem("celeventic_cookie_consent", "essential");
      localStorage.setItem("celeventic-cookie-consent", JSON.stringify({ essential: true }));
      localStorage.setItem("celeventic_locale", loc);
      document.cookie = `NEXT_LOCALE=${loc}; path=/`;
    } catch {}
  }, locale);
  await page.goto(`${BASE}/tickets/catalogue/preview/elite-ivory-salon`, {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  });
  await page.waitForSelector("[data-ticket-guest-experience]", { timeout: 60000 });
  await page.waitForTimeout(900);
  await dismissCookies(page);
  await page.screenshot({
    path: path.join(SHOTS, `elite-ivory-salon-locale-${locale}.png`),
    fullPage: true,
  });
  const art = page.locator("#ticket-artwork");
  if (await art.count()) {
    const p = path.join(EXPORTS, `elite-ivory-salon-locale-${locale}.png`);
    await art.screenshot({ path: p });
    try {
      await exportDesignedPdf(
        p,
        {
          templateId: "elite-ivory-salon",
          title: locale === "zh" ? "精英象牙沙龙" : "Salon ivoire d'élite",
          format: "portrait",
          locale,
          serial: `LOCALE-${locale.toUpperCase()}`,
          holderName: locale === "zh" ? "李伟" : "Camille Dupont",
          eventTitle: locale === "zh" ? "奢华VIP体验" : "Soirée VIP de luxe",
          demo: true,
        },
        path.join(EXPORTS, `elite-ivory-salon-locale-${locale}.pdf`)
      );
    } catch (e) {
      results.push({ rep: `locale-${locale}`, step: "pdf", error: String(e) });
    }
  }
  await context.close();
}

await browser.close();

const manifest = {
  base: BASE,
  generatedAt: new Date().toISOString(),
  representatives: REPS,
  links,
  results,
};
fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2));
fs.writeFileSync(
  path.join(OUT, "PREVIEW_LINKS.md"),
  [
    "# Representative ticket preview links",
    "",
    `Server: ${BASE}`,
    "",
    ...links.map(
      (l) =>
        `- **${l.label}** (\`${l.templateId}\`): [Public preview](${l.publicPreview}) · [Creative review](${l.review})`
    ),
    "",
  ].join("\n")
);
console.log(JSON.stringify(manifest, null, 2));
