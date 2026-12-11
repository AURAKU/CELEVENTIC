import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const manifestPath = process.env.ACCEPT_MANIFEST ?? "/tmp/browser-invite-manifest.json";
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const out = process.argv[2] || "/tmp/browser-acceptance";
const base = process.env.ACCEPT_BASE ?? "http://127.0.0.1:3126";
fs.mkdirSync(out, { recursive: true });

const PUBLIC_NAME = {
  "arch-green": "Vine Arch Chapel",
  "floral-garden": "Secret Garden Whisper",
  "glass-acrylic": "Frostlight Premiere",
  "kente-heritage-union": "Kente Heritage Union",
  "passport-luxe": "Visa Stamp Voyage",
  "gilded-vows": "Gilded Letter Vows",
  "emerald-promise": "Emerald Promise",
  "kente-court": "Kente Court Joy",
};

function installGuard(context) {
  return context.route(/https?:\/\/(?:www\.)?celeventic\.com(?::\d+)?\//, async (route) => {
    const url = new URL(route.request().url());
    await route.continue({ url: `${base}${url.pathname}${url.search}` });
  });
}

async function settle(page) {
  const essential = page.getByRole("button", { name: "Essential Only" });
  if (await essential.isVisible().catch(() => false)) {
    await essential.click().catch(() => undefined);
  }
}

async function openCatalogue(page, slug) {
  const response = await page.goto(`${base}/invitations/templates/${slug}`, {
    waitUntil: "domcontentloaded",
    timeout: 90000,
  });
  await settle(page);
  const play = page.getByRole("button", { name: /tap to play this template/i });
  if (await play.isVisible().catch(() => false)) {
    await play.click().catch(() => undefined);
  }
  const skip = page.getByRole("button", { name: "Skip invitation intro video" });
  const skipVisible = await skip
    .waitFor({ state: "visible", timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  return { status: response?.status() ?? null, skipVisible, skip };
}

function watch(page, bucket) {
  page.on("console", (msg) => {
    if (msg.type() === "error") bucket.console.push(msg.text().slice(0, 240));
  });
  page.on("pageerror", (error) => bucket.pageErrors.push(String(error).slice(0, 240)));
}

const browser = await chromium.launch({
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required"],
});

const results = [];

for (const template of manifest.templates) {
  const record = {
    slug: template.slug,
    catalogue: {},
    mobile: {},
    reduced: {},
    invite: {},
    seat: {},
    upload: {},
    thanks: {},
    scanner: {},
  };
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await installGuard(desktop);
  const page = await desktop.newPage();
  const errors = { console: [], pageErrors: [] };
  watch(page, errors);
  try {
    const opened = await openCatalogue(page, template.slug);
    record.catalogue.status = opened.status;
    record.catalogue.skipVisible = opened.skipVisible;
    const hero = await page.locator(`img[src*="/demo-media/${template.slug}/hero.jpg"]`).count();
    record.catalogue.heroImages = hero;
    if (opened.skipVisible) {
      await opened.skip.click();
      record.catalogue.skipped = true;
      await page.waitForTimeout(800);
    }
    const text = await page.locator("body").innerText();
    record.catalogue.publicName = text.includes(PUBLIC_NAME[template.slug]);
    record.catalogue.couple = text.includes(template.hostName) || text.includes(template.guestName);
    record.catalogue.canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    await page.screenshot({ path: path.join(out, `${template.slug}-desktop-catalogue.png`) });
    const box = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    record.catalogue.overflow = box.scroll > box.client + 2;
  } catch (error) {
    record.catalogue.error = String(error).slice(0, 300);
    await page.screenshot({ path: path.join(out, `${template.slug}-desktop-error.png`) }).catch(() => undefined);
  }
  record.catalogue.consoleErrors = errors.console.slice(0, 6);
  record.catalogue.pageErrors = errors.pageErrors.slice(0, 6);
  await desktop.close();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await installGuard(mobile);
  const mobilePage = await mobile.newPage();
  try {
    const opened = await openCatalogue(mobilePage, template.slug);
    record.mobile.status = opened.status;
    record.mobile.skipVisible = opened.skipVisible;
    const box = await mobilePage.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    record.mobile.overflow = box.scroll > box.client + 2;
    await mobilePage.screenshot({ path: path.join(out, `${template.slug}-mobile.png`) });
  } catch (error) {
    record.mobile.error = String(error).slice(0, 240);
  }
  await mobile.close();

  const reduced = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  await installGuard(reduced);
  const reducedPage = await reduced.newPage();
  await reducedPage.emulateMedia({ reducedMotion: "reduce" });
  try {
    const opened = await openCatalogue(reducedPage, template.slug);
    record.reduced.status = opened.status;
    record.reduced.skipVisible = opened.skipVisible;
    const text = await reducedPage.locator("body").innerText();
    record.reduced.hasContent = text.length > 80;
    await reducedPage.screenshot({ path: path.join(out, `${template.slug}-reduced.png`) });
  } catch (error) {
    record.reduced.error = String(error).slice(0, 240);
  }
  await reduced.close();

  const inviteContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await installGuard(inviteContext);
  const invite = await inviteContext.newPage();
  const inviteErrors = { console: [], pageErrors: [] };
  watch(invite, inviteErrors);
  try {
    const response = await invite.goto(`${base}${template.invitePath}`, {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    await settle(invite);
    record.invite.status = response?.status() ?? null;
    record.invite.finalUrl = new URL(invite.url()).pathname;
    record.invite.canonical = await invite.locator('link[rel="canonical"]').getAttribute("href");
    const body = await invite.locator("body").innerText();
    record.invite.couple = body.includes(template.hostName) || body.includes(template.guestName);
    record.invite.qr = (await invite.locator("img[alt*='QR' i], img[src^='data:image']").count()) > 0;
    const accept = invite.getByRole("button", { name: "Accept" });
    if (await accept.isVisible().catch(() => false)) {
      await accept.click();
      await invite.getByTestId("rsvp-guest-feedback").waitFor({ state: "visible", timeout: 15000 });
      record.invite.rsvp = await invite.getByTestId("rsvp-guest-feedback").innerText();
    } else {
      record.invite.rsvp = "accept-button-missing";
    }
    record.invite.seating = /Table 4/.test(body) || /Table 4/.test(await invite.locator("body").innerText());
    await invite.screenshot({ path: path.join(out, `${template.slug}-invite.png`) });
  } catch (error) {
    record.invite.error = String(error).slice(0, 300);
    await invite.screenshot({ path: path.join(out, `${template.slug}-invite-error.png`) }).catch(() => undefined);
  }
  record.invite.consoleErrors = inviteErrors.console.slice(0, 6);
  record.invite.pageErrors = inviteErrors.pageErrors.slice(0, 6);

  try {
    const seat = await invite.goto(`${base}${template.seatPath}`, { waitUntil: "domcontentloaded", timeout: 60000 });
    record.seat.status = seat?.status() ?? null;
    record.seat.text = /Table 4|seat|not found|unavailable/i.test(await invite.locator("body").innerText());
    await invite.screenshot({ path: path.join(out, `${template.slug}-seat.png`) });
  } catch (error) {
    record.seat.error = String(error).slice(0, 200);
  }

  try {
    const upload = await invite.goto(`${base}${template.uploadPath}`, { waitUntil: "domcontentloaded", timeout: 60000 });
    record.upload.status = upload?.status() ?? null;
    await invite.waitForTimeout(1500);
    const file = invite.locator('input[type="file"]').first();
    if (await file.count()) {
      await file.setInputFiles(path.join(process.cwd(), "public", template.hero.replace(/^\//, "")));
      await invite.waitForTimeout(1000);
      record.upload.preview = (await invite.locator("img").count()) > 0;
      const share = invite.getByRole("button", { name: "Share selected photos" });
      if (await share.isEnabled().catch(() => false)) {
        await share.click();
        await invite.waitForTimeout(2500);
      }
      record.upload.body = (await invite.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 180);
    } else {
      record.upload.body = (await invite.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 180);
    }
    await invite.screenshot({ path: path.join(out, `${template.slug}-upload.png`) });
  } catch (error) {
    record.upload.error = String(error).slice(0, 200);
  }

  try {
    const thanks = await invite.goto(`${base}${template.thankYouPath}`, { waitUntil: "domcontentloaded", timeout: 60000 });
    record.thanks.status = thanks?.status() ?? null;
    record.thanks.canonical = await invite.locator('link[rel="canonical"]').getAttribute("href");
    record.thanks.copy = /thank/i.test(await invite.locator("body").innerText());
    await invite.screenshot({ path: path.join(out, `${template.slug}-thanks.png`) });
  } catch (error) {
    record.thanks.error = String(error).slice(0, 200);
  }
  await inviteContext.close();
  results.push(record);
  console.log("template", template.slug, record.catalogue.status, record.invite.status, record.invite.rsvp ?? record.invite.error ?? "");
}

const scannerContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
await installGuard(scannerContext);
const scanner = await scannerContext.newPage();
const scanRecord = { login: null, templates: [] };
try {
  await scanner.goto(`${base}/auth/login`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await settle(scanner);
  await scanner.locator('input[name="identifier"], input[type="email"]').first().fill(manifest.email);
  await scanner.locator('input[type="password"]').first().fill(manifest.password);
  await scanner.getByRole("button", { name: /sign in|log in|continue/i }).click();
  await scanner.waitForTimeout(2000);
  scanRecord.login = new URL(scanner.url()).pathname;
  for (const template of manifest.templates) {
    const one = { slug: template.slug };
    try {
      await scanner.goto(`${base}/dashboard/qr?eventId=${template.eventId}`, {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      });
      await scanner.waitForTimeout(1000);
      const input = scanner.locator('input[placeholder*="QR token"], input[placeholder*="4-digit"]').first();
      await input.fill(template.passToken);
      await scanner.getByRole("button", { name: "Verify & Check In" }).click();
      await scanner.waitForTimeout(1500);
      one.first = (await scanner.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 220);
      await input.fill(template.passToken);
      await scanner.getByRole("button", { name: "Verify & Check In" }).click();
      await scanner.waitForTimeout(1500);
      one.second = (await scanner.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 220);
      await scanner.screenshot({ path: path.join(out, `${template.slug}-scanner.png`) });
    } catch (error) {
      one.error = String(error).slice(0, 240);
    }
    scanRecord.templates.push(one);
    console.log("scanner", template.slug, one.error ?? one.first?.slice(0, 80));
  }
} catch (error) {
  scanRecord.error = String(error).slice(0, 300);
}
await scannerContext.close();

const edge = await browser.newContext();
await installGuard(edge);
const edgePage = await edge.newPage();
const edges = {};
for (const [name, url] of [
  ["missing-invite", `${base}/invite/missing-browser-acceptance`],
  ["missing-seat", `${base}/seat/missing-browser-acceptance`],
  ["missing-thanks", `${base}/thank-you/missing-browser-acceptance`],
]) {
  const response = await edgePage.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  edges[name] = {
    status: response?.status() ?? null,
    text: (await edgePage.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 160),
  };
}
await edge.close();
await browser.close();

const summary = {
  templates: results.map((record) => ({
    slug: record.slug,
    catalogue: record.catalogue,
    mobile: record.mobile,
    reduced: record.reduced,
    invite: {
      ...record.invite,
      consoleErrors: record.invite.consoleErrors,
    },
    seat: record.seat,
    upload: record.upload,
    thanks: record.thanks,
  })),
  scanner: {
    login: scanRecord.login,
    error: scanRecord.error,
    templates: scanRecord.templates.map((item) => ({
      slug: item.slug,
      error: item.error,
      firstAdmitted: /admitted/i.test(item.first || ""),
      duplicateBlocked: /already/i.test(item.second || ""),
      first: item.first,
      second: item.second,
    })),
  },
  edges,
};
fs.writeFileSync(path.join(out, "summary.json"), JSON.stringify(summary, null, 2));
console.log("wrote", path.join(out, "summary.json"));
