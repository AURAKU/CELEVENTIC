/**
 * Fresh-guest RSVP walk. No force clicks. Does not print tokens.
 * ACCEPT_MODE=standard|skip  ACCEPT_VIEW=desktop|mobile|reduced
 */
import { chromium } from "playwright";
import fs from "node:fs";

const base = process.env.ACCEPT_BASE ?? "http://127.0.0.1:3121";
const mode = process.env.ACCEPT_MODE ?? "standard";
const view = process.env.ACCEPT_VIEW ?? "desktop";
const manifest = JSON.parse(fs.readFileSync("/tmp/browser-invite-manifest.json", "utf8"));
const only = process.env.ACCEPT_SLUG;
const templates = manifest.templates.filter((item) => !only || item.slug === only);
const outDir = "/tmp/browser-acceptance";
fs.mkdirSync(outDir, { recursive: true });

const viewports = {
  desktop: { width: 1280, height: 800, reduced: false },
  mobile: { width: 390, height: 844, reduced: false },
  android: { width: 412, height: 915, reduced: false },
  reduced: { width: 1280, height: 800, reduced: true },
};
const viewport = viewports[view] ?? viewports.desktop;

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const commit = process.env.ACCEPT_COMMIT ?? "unknown";
const results = [];

async function clickIfVisible(locator) {
  if (!(await locator.isVisible().catch(() => false))) return false;
  try {
    await locator.click({ timeout: 2500 });
    return true;
  } catch {
    return false;
  }
}

for (const item of templates) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    reducedMotion: viewport.reduced ? "reduce" : "no-preference",
  });
  await context.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  const page = await context.newPage();
  const posts = [];
  page.on("response", (response) => {
    if (response.url().includes("/api/rsvp") && response.request().method() === "POST") {
      posts.push(response.status());
    }
  });
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (/^https?:\/\/(www\.)?celeventic\.com/.test(url)) {
      return route.continue({ url: url.replace(/^https?:\/\/(www\.)?celeventic\.com/, base) });
    }
    return route.continue();
  });
  const record = {
    slug: item.slug,
    mode,
    view,
    commit,
    run: manifest.run,
    status: 0,
    actions: [],
    posts: [],
    accepted: false,
    confirmation: false,
    error: "",
  };
  try {
    const response = await page.goto(base + item.invitePath, { waitUntil: "domcontentloaded", timeout: 90000 });
    record.status = response?.status() ?? 0;
    await page.evaluate(() => document.fonts?.ready).catch(() => {});
    const choice = page.getByTestId("rsvp-choice-ACCEPTED");
    const feedback = page.getByTestId("rsvp-guest-feedback");
    const deadline = Date.now() + 25000;
    while (Date.now() < deadline) {
      if (await feedback.isVisible().catch(() => false)) {
        record.confirmation = true;
        record.actions.push("already-confirmed");
        break;
      }
      const box = await choice.boundingBox().catch(() => null);
      if (box && box.height >= 8 && box.y >= 0 && box.y + box.height <= viewport.height + 8) {
        record.actions.push("choice-visible");
        break;
      }
      if (await clickIfVisible(page.getByRole("button", { name: "Open Invitation" }))) {
        record.actions.push("open");
        await page.waitForTimeout(400);
        continue;
      }
      const skip = page.getByRole("button", { name: "Skip invitation intro video" }).first();
      if ((await skip.count().catch(() => 0)) > 0 && !(await skip.isVisible().catch(() => false))) {
        record.actions.push("skip-hidden");
      }
      if (await clickIfVisible(skip)) {
        record.actions.push("skip");
        await page.waitForTimeout(400);
        continue;
      }
      if (await clickIfVisible(page.getByTestId("invitation-intro-continue"))) {
        record.actions.push("intro-continue");
        continue;
      }
      if (await clickIfVisible(page.getByRole("button", { name: "Essential Only" }))) {
        record.actions.push("cookie");
        continue;
      }
      if (await clickIfVisible(page.getByTestId("invitation-opening-continue"))) {
        record.actions.push("opening-continue");
        await page.waitForTimeout(600);
        continue;
      }
      const ceremony = page.locator(
        '[aria-label="Unfold the letter"], [aria-label="Pop to reveal"], [aria-label="Open the court"], [aria-label="Open passport invitation"], [data-envelope-seal="true"]'
      ).first();
      if ((await ceremony.count()) > 0 && (await ceremony.isVisible().catch(() => false))) {
        const armed = await ceremony.getAttribute("data-ceremony-armed").catch(() => null);
        if (armed === "false") {
          record.actions.push("seal-wait");
          await page.waitForTimeout(400);
          continue;
        }
        await ceremony.click({ timeout: 4000 });
        record.actions.push("ceremony");
        await page.waitForTimeout(1200);
        continue;
      }
      if (await clickIfVisible(page.getByRole("button", { name: /tap to begin/i }))) {
        record.actions.push("begin");
        continue;
      }
      if (await clickIfVisible(page.getByTestId("invitation-guest-reply"))) {
        record.actions.push("reply");
        await page.waitForTimeout(400);
        continue;
      }
      if (await clickIfVisible(page.getByRole("button", { name: /^RSVP$/i }))) {
        record.actions.push("dock");
        await page.waitForTimeout(400);
        continue;
      }
      record.actions.push("wait");
      await page.waitForTimeout(400);
    }
    if (!record.confirmation) {
      try {
        await choice.click({ timeout: 5000 });
        record.actions.push("accept");
        await page.waitForTimeout(1500);
        record.confirmation = await feedback.isVisible().catch(() => false);
        record.accepted = posts.includes(200);
      } catch (error) {
        record.error = String(error).split("\n")[0].slice(0, 220);
      }
    }
    record.posts = posts;
  } catch (error) {
    record.error = String(error).split("\n")[0].slice(0, 220);
    record.posts = posts;
  }
  await page.screenshot({ path: `${outDir}/${item.slug}-${mode}-${view}.png`, fullPage: false }).catch(() => {});
  await context.close();
  results.push(record);
  process.stdout.write(
    `${item.slug} ${mode} ${view} accepted=${record.accepted} posts=${JSON.stringify(record.posts)} confirm=${record.confirmation} actions=${record.actions.join(">")} err=${record.error}\n`
  );
}

const summaryPath = `${outDir}/fresh-${mode}-${view}.json`;
fs.writeFileSync(summaryPath, JSON.stringify({ commit, run: manifest.run, mode, view, results }, null, 2));
await browser.close();
