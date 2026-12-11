import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const manifest = JSON.parse(fs.readFileSync("/tmp/browser-invite-manifest.json", "utf8"));
const out = "/tmp/browser-acceptance";
const base = "http://127.0.0.1:3107";
const browser = await chromium.launch({
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required"],
});

async function reachRsvp(page) {
  await page.getByRole("button", { name: "Open Invitation" }).click();
  await page.getByRole("button", { name: "Skip invitation intro video" }).click();
  const begin = page.getByRole("button", { name: /tap to begin/i });
  if (await begin.isVisible().catch(() => false)) await begin.click();
  await page.getByRole("button", { name: "Accept" }).waitFor({ state: "visible", timeout: 20000 });
}

const results = [];
for (const template of manifest.templates) {
  const record = { slug: template.slug };
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.route(/https?:\/\/(?:www\.)?celeventic\.com(?::\d+)?\//, async (route) => {
    const url = new URL(route.request().url());
    await route.continue({ url: `${base}${url.pathname}${url.search}` });
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 160)));
  try {
    await page.goto(`${base}${template.invitePath}`, { waitUntil: "domcontentloaded", timeout: 90000 });
    await reachRsvp(page);
    const text = await page.locator("body").innerText();
    record.couple = text.toLowerCase().includes(template.guestName.toLowerCase());
    record.qr = /qr pass|qr/i.test(text);
    record.seating = /table 4/i.test(text);
    await page.getByRole("button", { name: "Accept" }).click({ force: true });
    const feedback = page.getByTestId("rsvp-guest-feedback");
    const confirmed = await feedback.waitFor({ state: "visible", timeout: 15000 }).then(() => true).catch(() => false);
    record.confirmed = confirmed;
    if (confirmed) record.rsvp = (await feedback.innerText()).replace(/\s+/g, " ").slice(0, 120);
    else record.alert = (await page.locator("[role='alert'], .text-red-600").allInnerTexts()).join(" ").slice(0, 160);
    await page.screenshot({ path: path.join(out, `${template.slug}-rsvp.png`) });
  } catch (error) {
    record.error = String(error).slice(0, 220);
    await page.screenshot({ path: path.join(out, `${template.slug}-rsvp-error.png`) }).catch(() => undefined);
  }
  record.pageErrors = errors;
  await context.close();
  results.push(record);
  console.log("rsvp", template.slug, record.confirmed, record.rsvp || record.alert || record.error || "");
}

const context = await browser.newContext();
const page = await context.newPage();
const login = {};
try {
  await page.goto(`${base}/auth/login`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.locator("#identifier").fill(manifest.email);
  await page.locator("#password").fill(manifest.password);
  await page.locator("form button[type='submit']").click();
  await page.waitForTimeout(2500);
  login.path = new URL(page.url()).pathname;
  login.alert = (await page.locator("form").innerText()).replace(/\s+/g, " ").slice(0, 180);
} catch (error) {
  login.error = String(error).slice(0, 200);
}
await context.close();
await browser.close();
fs.writeFileSync(path.join(out, "rsvp.json"), JSON.stringify({ results, login }, null, 2));
console.log("login", login.path, login.alert || login.error);
console.log("wrote rsvp.json");
