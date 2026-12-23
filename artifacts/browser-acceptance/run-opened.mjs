import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const manifest = JSON.parse(fs.readFileSync("/tmp/browser-invite-manifest.json", "utf8"));
const out = "/tmp/browser-acceptance";
const base = "http://127.0.0.1:3107";

function installGuard(context) {
  return context.route(/https?:\/\/(?:www\.)?celeventic\.com(?::\d+)?\//, async (route) => {
    const url = new URL(route.request().url());
    await route.continue({ url: `${base}${url.pathname}${url.search}` });
  });
}

const browser = await chromium.launch({
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required"],
});

async function openInvitation(page) {
  const open = page.getByRole("button", { name: "Open Invitation" });
  await open.waitFor({ state: "visible", timeout: 20000 });
  await open.click();
  const skip = page.getByRole("button", { name: "Skip invitation intro video" });
  await skip.waitFor({ state: "visible", timeout: 20000 });
  await skip.click();
  await skip.waitFor({ state: "hidden", timeout: 15000 }).catch(() => undefined);
  await page.getByRole("button", { name: "Accept" }).scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Accept" }).waitFor({ state: "visible", timeout: 20000 });
  return true;
}

const results = [];
for (const template of manifest.templates) {
  const record = { slug: template.slug };
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await installGuard(context);
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 180));
  });
  page.on("pageerror", (error) => consoleErrors.push(String(error).slice(0, 180)));
  try {
    await page.goto(`${base}${template.invitePath}`, { waitUntil: "domcontentloaded", timeout: 90000 });
    record.openedSkip = await openInvitation(page);
    await page.getByRole("button", { name: "Accept" }).waitFor({ state: "visible", timeout: 20000 });
    const text = await page.locator("body").innerText();
    record.couple = text.includes(template.hostName);
    record.guest = text.includes(template.guestName);
    record.qr = (await page.locator("img[alt*='QR' i], canvas, img[src^='data:image']").count()) > 0;
    record.seatingBefore = /Table 4/.test(text);
    await page.screenshot({ path: path.join(out, `${template.slug}-opened.png`) });
    await page.getByRole("button", { name: "Accept" }).click();
    await page.getByTestId("rsvp-guest-feedback").waitFor({ state: "visible", timeout: 15000 });
    record.rsvp = (await page.getByTestId("rsvp-guest-feedback").innerText()).replace(/\s+/g, " ").slice(0, 140);
    await page.screenshot({ path: path.join(out, `${template.slug}-rsvp.png`) });
  } catch (error) {
    record.error = String(error).slice(0, 240);
    await page.screenshot({ path: path.join(out, `${template.slug}-opened-error.png`) }).catch(() => undefined);
  }
  record.consoleErrors = consoleErrors.slice(0, 4);
  await context.close();
  results.push(record);
  console.log("opened", template.slug, record.rsvp || record.error || "");
}

const reduced = [];
for (const template of manifest.templates) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await installGuard(context);
  const page = await context.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  const record = { slug: template.slug };
  try {
    await page.goto(`${base}${template.invitePath}`, { waitUntil: "domcontentloaded", timeout: 90000 });
    const open = page.getByRole("button", { name: /open invitation/i });
    record.intro = await open.isVisible().catch(() => false);
    if (record.intro) await open.click();
    await page.waitForTimeout(1200);
    const box = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    record.overflow = box.scroll > box.client + 2;
    record.skip = await page.getByRole("button", { name: "Skip invitation intro video" }).isVisible().catch(() => false);
    await page.screenshot({ path: path.join(out, `${template.slug}-mobile-opened.png`) });
  } catch (error) {
    record.error = String(error).slice(0, 200);
  }
  reduced.push(record);
  await context.close();
  console.log("mobile", template.slug, record.intro, record.overflow, record.error || "");
}

const scanner = { templates: [] };
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
await installGuard(context);
const page = await context.newPage();
try {
  await page.goto(`${base}/auth/login`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.locator("#identifier").waitFor({ state: "visible", timeout: 20000 });
  await page.locator("#identifier").fill(manifest.email);
  await page.locator("#password").fill(manifest.password);
  await page.locator("form button[type='submit']").click();
  await page.waitForURL(/\/dashboard/, { timeout: 20000 });
  scanner.login = new URL(page.url()).pathname;
  for (const template of manifest.templates) {
    const one = { slug: template.slug };
    await page.goto(`${base}/dashboard/qr?eventId=${template.eventId}`, { waitUntil: "domcontentloaded", timeout: 60000 });
    const input = page.locator("input").filter({ hasNot: page.locator("[type='hidden']") }).nth(0);
    await page.getByPlaceholder(/QR token|4-digit/i).fill(template.passToken);
    await page.getByRole("button", { name: "Verify & Check In" }).click();
    await page.waitForTimeout(1200);
    one.first = (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 180);
    await page.getByPlaceholder(/QR token|4-digit/i).fill(template.passToken);
    await page.getByRole("button", { name: "Verify & Check In" }).click();
    await page.waitForTimeout(1200);
    one.second = (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 180);
    one.firstAdmitted = /admitted/i.test(one.first);
    one.duplicateBlocked = /already/i.test(one.second);
    scanner.templates.push(one);
    await page.screenshot({ path: path.join(out, `${template.slug}-scanner.png`) });
    console.log("scan", template.slug, one.firstAdmitted, one.duplicateBlocked);
  }
} catch (error) {
  scanner.error = String(error).slice(0, 300);
  console.log("scan-error", scanner.error);
}
await context.close();
await browser.close();

fs.writeFileSync(
  path.join(out, "opened.json"),
  JSON.stringify({ results, reduced, scanner }, null, 2)
);
console.log("wrote opened.json");
