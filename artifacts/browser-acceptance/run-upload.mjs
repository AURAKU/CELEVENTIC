/**
 * Photo upload and thank-you for the journey guest. Does not print tokens.
 */
import { chromium } from "playwright";
import fs from "node:fs";

const base = process.env.ACCEPT_BASE ?? "http://127.0.0.1:3126";
const manifest = JSON.parse(fs.readFileSync("/tmp/browser-manifests/journey.json", "utf8"));
const first = manifest.templates[0];
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);
fs.mkdirSync("/tmp/browser-acceptance", { recursive: true });
fs.writeFileSync("/tmp/browser-acceptance/guest-photo.png", png);

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.route("**/*", (route) => {
  const url = route.request().url();
  if (/^https?:\/\/(www\.)?celeventic\.com/.test(url)) {
    return route.continue({ url: url.replace(/^https?:\/\/(www\.)?celeventic\.com/, base) });
  }
  return route.continue();
});

const uploadResponse = await page.goto(base + first.uploadPath, {
  waitUntil: "domcontentloaded",
  timeout: 90000,
});
async function dismissCookie() {
  const cookie = page.getByRole("button", { name: /essential only/i });
  if (await cookie.isVisible().catch(() => false)) await cookie.click().catch(() => {});
}
await dismissCookie();
await page.getByText(/Add photos|Photo uploads are closed|uploads are closed/i).first().waitFor({
  state: "visible",
  timeout: 20000,
});
await dismissCookie();
const name = page.getByLabel(/your name/i);
if (await name.isVisible().catch(() => false)) await name.fill(first.guestName);
const consent = page.locator("#consent");
if (await consent.count()) {
  await consent.scrollIntoViewIfNeeded();
  await consent.check();
}
await page.locator('input[type="file"]').first().setInputFiles(
  "/home/celeadmin/apps/celeventic-integration/public/demo-media/arch-green/hero.jpg"
);
const share = page.getByRole("button", { name: /share selected photos/i });
const shareVisible = await share.waitFor({ state: "visible", timeout: 45000 }).then(() => true).catch(() => false);
if (shareVisible) {
  await dismissCookie();
  await share.click();
}
const received = page.getByText(/memor(?:y|ies) received/i);
const receivedOk = shareVisible
  ? await received.waitFor({ state: "visible", timeout: 20000 }).then(() => true).catch(() => false)
  : false;
const uploadBody = (await page.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ");
const upload = `http=${uploadResponse?.status() ?? 0} shared=${receivedOk} hint=${uploadBody.slice(0, 140)}`;
console.log(`upload ${upload}`);
if (!receivedOk) await page.screenshot({ path: "/tmp/browser-acceptance/journey-upload.png" });

const thanks = await page.goto(base + first.thankYouPath, {
  waitUntil: "domcontentloaded",
  timeout: 90000,
});
await dismissCookie();
const thanksReady = await page
  .getByText(/thank you/i)
  .first()
  .waitFor({ state: "visible", timeout: 25000 })
  .then(() => true)
  .catch(() => false);
const thanksBody = (await page.locator("body").innerText({ timeout: 15000 }).catch(() => "")).replace(/\s+/g, " ");
const thankYou = `http=${thanks?.status() ?? 0} thanks=${thanksReady} hint=${thanksBody.slice(0, 120)}`;
console.log(`thanks ${thankYou}`);
await browser.close();
process.exit(receivedOk && thanks?.status() === 200 && thanksReady ? 0 : 1);
