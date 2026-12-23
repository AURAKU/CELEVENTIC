/**
 * Isolated invitation walk-through. Rewrites celeventic.com to the loopback server.
 * Reads /tmp/browser-invite-manifest.json and does not print tokens.
 */
import { chromium } from "playwright";
import fs from "node:fs";

const base = process.env.ACCEPT_BASE ?? "http://127.0.0.1:3108";
const manifest = JSON.parse(fs.readFileSync("/tmp/browser-invite-manifest.json", "utf8"));
const only = process.env.ACCEPT_SLUG;
const templates = manifest.templates.filter((item) => !only || item.slug === only);
const outDir = "/tmp/browser-acceptance";
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const results = [];

for (const item of templates) {
  const record = {
    slug: item.slug,
    desktop: null,
    mobile: null,
    reduced: null,
  };
  const viewports = [
    { name: "desktop", width: 1280, height: 800, reduced: false },
    { name: "mobile", width: 390, height: 844, reduced: false },
    { name: "reduced", width: 1280, height: 800, reduced: true },
  ].filter((item) => !process.env.ACCEPT_VIEW || item.name === process.env.ACCEPT_VIEW);
  for (const viewport of viewports) {
    const page = await browser.newPage({
      viewport: { width: viewport.width, height: viewport.height },
      reducedMotion: viewport.reduced ? "reduce" : "no-preference",
    });
    const consoleErrors = [];
    const rsvpPosts = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 180));
    });
    page.on("pageerror", (error) => consoleErrors.push(String(error).slice(0, 180)));
    page.setDefaultTimeout(5000);
    page.on("response", (response) => {
      if (response.url().includes("/api/rsvp") && response.request().method() === "POST") {
        rsvpPosts.push(response.status());
      }
    });
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (url.startsWith("https://www.celeventic.com") || url.startsWith("https://celeventic.com")) {
        const next = url.replace(/^https:\/\/(www\.)?celeventic\.com/, base);
        return route.continue({ url: next });
      }
      if (url.startsWith("http://www.celeventic.com") || url.startsWith("http://celeventic.com")) {
        const next = url.replace(/^http:\/\/(www\.)?celeventic\.com/, base);
        return route.continue({ url: next });
      }
      return route.continue();
    });
    const step = { viewport: viewport.name, status: 0, opened: false, skipped: false, tapped: false, revealed: false, accepted: false, rsvp: [], consoleErrors: [] };
    try {
      const response = await page.goto(base + item.invitePath, { waitUntil: "domcontentloaded", timeout: 90000 });
      step.status = response?.status() ?? 0;
      const essential = page.getByRole("button", { name: "Essential Only" });
      if (await essential.isVisible().catch(() => false)) await essential.click({ timeout: 2000, force: true }).catch(() => {});
      const choice = page.getByTestId("rsvp-choice-ACCEPTED");
      const ceremony = page.locator(
        '[aria-label="Unfold the letter"], [aria-label="Pop to reveal"], [aria-label="Open the court"], [aria-label="Open passport invitation"], [data-envelope-seal="true"]'
      );
      step.actions = [];
      const beginGate = page.getByRole("button", { name: /tap to begin/i });
      async function replyReady() {
        if ((await ceremony.count()) > 0) return false;
        if (await beginGate.isVisible().catch(() => false)) return false;
        const box = await choice.boundingBox().catch(() => null);
        if (!box || box.height < 8) return false;
        const viewport = page.viewportSize();
        const height = viewport?.height ?? 800;
        return box.y >= 0 && box.y + box.height <= height + 40;
      }
      for (let attempt = 0; attempt < 28 && !(await replyReady()); attempt++) {
        if (await essential.isVisible().catch(() => false)) {
          await essential.click({ timeout: 2000 }).catch(() => {});
          step.actions.push("cookie");
        }
        const reply = page.getByTestId("invitation-guest-reply");
        if (await reply.isVisible().catch(() => false)) {
          await reply.click({ timeout: 2000 });
          step.actions.push("reply");
          step.revealed = true;
          await page.waitForTimeout(500);
          continue;
        }
        const continueOpening = page.getByTestId("invitation-opening-continue");
        const continueIntro = page.getByTestId("invitation-intro-continue");
        if (await continueIntro.isVisible().catch(() => false)) {
          await continueIntro.click({ timeout: 2000 });
          step.actions.push("intro-continue");
          step.skipped = true;
          await page.waitForTimeout(400);
          continue;
        }
        if (await continueOpening.isVisible().catch(() => false)) {
          await continueOpening.click({ timeout: 2000 });
          step.actions.push("opening-continue");
          step.skipped = true;
          await page.waitForTimeout(600);
          continue;
        }
        const opener = ceremony.first();
        if ((await opener.count()) > 0) {
          const label = (await opener.getAttribute("aria-label").catch(() => "")) || "seal";
          const armed = await opener.getAttribute("data-ceremony-armed").catch(() => null);
          if (armed === "false") {
            step.actions.push("seal-wait");
            await page.waitForTimeout(400);
            continue;
          }
          await opener.evaluate((el) => {
            el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
            if (typeof el.click === "function") el.click();
          });
          if (armed === "true") {
            await opener.click({ timeout: 2000, force: true }).catch(() => {});
          }
          step.actions.push(label);
          step.tapped = true;
          await page.waitForTimeout(1300);
          continue;
        }
        const begin = page.getByRole("button", { name: /tap to begin/i });
        const skip = page.getByRole("button", { name: "Skip invitation intro video" });
        const open = page.getByRole("button", { name: "Open Invitation" });
        const named = [
          { locator: skip, action: "skip" },
          { locator: open, action: "open" },
          { locator: begin, action: "begin" },
        ];
        let advanced = false;
        for (const item of named) {
          if (await item.locator.isVisible().catch(() => false)) {
            await item.locator.click({ timeout: 2000, force: true });
            step.actions.push(item.action);
            advanced = true;
            break;
          }
        }
        if (advanced) {
          await page.waitForTimeout(600);
          continue;
        }
        const scrolled = await page.evaluate(() => {
          const el = document.getElementById("rsvp");
          const scroller = el?.closest(".inv-paged-scroll");
          if (!el || !scroller) return false;
          const elRect = el.getBoundingClientRect();
          const scrollerRect = scroller.getBoundingClientRect();
          scroller.scrollTo({
            top: Math.max(0, scroller.scrollTop + (elRect.top - scrollerRect.top)),
            behavior: "auto",
          });
          return true;
        });
        if (scrolled) {
          step.actions.push("scroll-rsvp");
          await page.waitForTimeout(400);
          continue;
        }
        const dock = page.getByRole("button", { name: /^RSVP$/i });
        if (await dock.isVisible().catch(() => false)) {
          await dock.click({ timeout: 2000, force: true });
          step.actions.push("dock");
          step.revealed = true;
          await page.waitForTimeout(600);
          continue;
        }
        const nextScene = page.getByRole("button", { name: "Next scene" });
        if (await nextScene.isVisible().catch(() => false)) {
          await nextScene.click({ timeout: 2000, force: true }).catch(() => {});
          step.actions.push("next");
          await page.waitForTimeout(500);
          continue;
        }
        step.actions.push("wait");
        await page.waitForTimeout(500);
      }
      await choice.waitFor({ state: "visible", timeout: 15000 });
      const nameBox = page.locator('#rsvp input, input[placeholder*="name" i]');
      if (await nameBox.count()) {
        const current = await nameBox.first().inputValue().catch(() => "");
        if (!current.trim() && item.guestName) await nameBox.first().fill(item.guestName);
      }
      const pending = page
        .waitForResponse(
          (response) => response.url().includes("/api/rsvp") && response.request().method() === "POST",
          { timeout: 20000 }
        )
        .catch(() => null);
      await choice.click({ timeout: 4000, force: true });
      const posted = await pending;
      if (!posted) throw new Error("RSVP click did not produce a response");
      step.accepted = true;
      step.rsvp = [posted.status()];
      const payload = await posted.json().catch(() => ({}));
      step.rsvpResponse = payload.response ?? payload.error ?? null;
      const body = await page.locator("body").innerText();
      step.thanks = /thank|accepted|see you/i.test(body);
      step.seatHint = /table|seat/i.test(body);
    } catch (error) {
      step.error = String(error).split("\n")[0].slice(0, 240);
    }
    step.consoleErrors = consoleErrors.filter((line) => !/favicon|Download the React DevTools/i.test(line));
    await page.screenshot({ path: `${outDir}/${item.slug}-${viewport.name}-seal.png`, fullPage: false }).catch(() => {});
    record[viewport.name] = step;
    await page.close();
  }
  results.push(record);
  process.stdout.write(`${item.slug} desktop=${record.desktop?.accepted} rsvp=${JSON.stringify(record.desktop?.rsvp)} actions=${(record.desktop?.actions ?? []).join(">")} err=${record.desktop?.error ?? ""}\n`);
}

fs.writeFileSync(`${outDir}/seal-summary.json`, JSON.stringify(results, null, 2));
await browser.close();
