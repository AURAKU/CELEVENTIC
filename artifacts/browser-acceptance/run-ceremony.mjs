/**
 * Ceremony RSVP walk. No force clicks. Does not print tokens or passwords.
 * ACCEPT_MODE=standard|skip|reduced
 * ACCEPT_VIEW=desktop|mobile
 * ACCEPT_MANIFEST=/tmp/browser-manifests/<mode>.json
 */
import { chromium } from "playwright";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const base = process.env.ACCEPT_BASE ?? "http://127.0.0.1:3126";
const mode = process.env.ACCEPT_MODE ?? "standard";
const view = process.env.ACCEPT_VIEW ?? "desktop";
const manifestPath = process.env.ACCEPT_MANIFEST ?? "/tmp/browser-invite-manifest.json";
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const only = process.env.ACCEPT_SLUG || "";
const exclude = new Set((process.env.ACCEPT_EXCLUDE || "").split(",").filter(Boolean));
const templates = manifest.templates.filter((item) => (!only || item.slug === only) && !exclude.has(item.slug));
const outDir = "/tmp/browser-acceptance";
fs.mkdirSync(outDir, { recursive: true });

const viewports = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
  android: { width: 412, height: 915 },
};
const viewport = viewports[view] ?? viewports.desktop;
const reduced = mode === "reduced";
const touch = view !== "desktop";
const userAgents = {
  mobile:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  android:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
};

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

function guestStatus(slug) {
  const eventSlug = `browser-${slug}-${manifest.run}`;
  const sql = `SELECT g.status FROM guests g JOIN events e ON e.id = g.eventId WHERE e.slug = '${eventSlug}' LIMIT 1;`;
  return execFileSync("/home/celeadmin/.local/bin/sqlite3", ["/tmp/browser-invite.db", sql], {
    encoding: "utf8",
  }).trim();
}

async function visible(locator) {
  return locator.isVisible().catch(() => false);
}

async function clickVisible(locator, timeout = 5000) {
  await locator.waitFor({ state: "visible", timeout });
  if (touch) await locator.tap({ timeout });
  else await locator.click({ timeout });
}

async function clearIntro(page, actions) {
  const open = page.locator('button[data-hydrated="true"]', { hasText: "Open Invitation" }).or(
    page.getByRole("button", { name: "Open Invitation", exact: true })
  );
  const intro = page.locator("[data-celeventic-soft-intro]");
  await open.first().waitFor({ state: "visible", timeout: 20000 });
  await page.locator('button[data-hydrated="true"]').first().waitFor({ state: "visible", timeout: 15000 }).catch(() => {});

  if (mode === "skip") {
    await clickVisible(open.first(), 20000);
    actions.push("open");
    const skip = page.getByRole("button", { name: "Skip invitation intro video" }).first();
    await clickVisible(skip, 8000);
    actions.push("skip");
    await intro.waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    return;
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    if (!(await intro.count().catch(() => 0))) {
      actions.push("intro-ended");
      return;
    }
    const unsound = page.getByTestId("invitation-intro-continue");
    if (await visible(unsound)) {
      await unsound.click({ timeout: 4000 });
      actions.push("play-failed");
      await intro.waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
      return;
    }
    const gate = open.first();
    if (await visible(gate)) {
      await gate.click({ timeout: 8000 });
      actions.push(attempt === 0 ? "open" : "open-retry");
    }
    if (reduced) {
      await intro.waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
      if (!(await intro.count().catch(() => 0))) {
        actions.push("reduced-exit");
        return;
      }
      continue;
    }
    const started = Date.now();
    let playing = false;
    while (Date.now() - started < 6000) {
      if (!(await intro.count().catch(() => 0))) {
        actions.push("intro-ended");
        return;
      }
      if (await visible(unsound)) break;
      if ((await page.locator('[data-playback-started="true"]').count().catch(() => 0)) > 0) {
        playing = true;
        actions.push("playing");
        break;
      }
      await page.waitForTimeout(200);
    }
    if (!playing) continue;
    const deadline = Date.now() + 16000;
    while (Date.now() < deadline) {
      if (!(await intro.count().catch(() => 0))) {
        actions.push("intro-ended");
        return;
      }
      if (await visible(page.getByTestId("invitation-intro-continue"))) {
        await page.getByTestId("invitation-intro-continue").click({ timeout: 4000 });
        actions.push("play-failed");
        await intro.waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
        return;
      }
      await page.waitForTimeout(250);
    }
  }
  throw new Error("intro-still-open");
}

async function finishCeremony(page, slug, actions) {
  await dismissCookie(page, actions);
  const tap = page.getByRole("button", { name: /^Tap to Begin/i }).first();
  if (await visible(tap)) {
    await clickVisible(tap, 8000);
    actions.push("tap-begin");
  }

  const reducedGate = page.getByRole("button", { name: "Open invitation", exact: true });
  const ownsReduced = slug === "emerald-promise" || slug === "gilded-vows";
  if (reduced && !ownsReduced) {
    await clickVisible(reducedGate, 12000);
    actions.push("reduced-gate");
    return;
  }

  if (slug === "floral-garden") {
    await clickVisible(page.getByRole("button", { name: "Let the petals fall" }), 12000);
    actions.push("petals");
    return;
  }
  if (slug === "passport-luxe") {
    await clickVisible(page.getByRole("button", { name: "Open passport invitation" }), 12000);
    actions.push("passport");
    return;
  }
  if (slug === "kente-heritage-union") {
    const handle = page.getByRole("button", { name: "Draw the cloth" });
    await clickVisible(handle, 12000);
    await page.waitForTimeout(800);
    actions.push(touch ? "cloth-tap" : "cloth");
    return;
  }
  if (slug === "arch-green") {
    await clickVisible(page.getByRole("button", { name: "Enter the hall" }), 12000);
    actions.push("palace");
    return;
  }
  if (slug === "gilded-vows") {
    await clickVisible(page.getByRole("button", { name: "Unfold the letter" }), 12000);
    actions.push("letter");
    return;
  }
  if (slug === "emerald-promise") {
    const seal = page.locator('[data-envelope-seal="true"][data-ceremony-armed="true"]');
    await clickVisible(seal, 12000);
    actions.push("seal");
    await page
      .getByTestId("invitation-guest-reply")
      .or(page.getByTestId("rsvp-choice-ACCEPTED"))
      .or(page.getByRole("button", { name: /^Accept$/ }))
      .first()
      .waitFor({ state: "visible", timeout: 15000 })
      .catch(() => {});
    return;
  }
  if (slug === "kente-court") {
    const court = page.getByRole("button", { name: /Open the court|Pop to reveal/i }).first();
    await clickVisible(court, 12000);
    actions.push("court");
    await page.waitForTimeout(1000);
    return;
  }
  const portal = page.getByTestId("invitation-guest-reply").or(page.getByRole("button", { name: "RSVP", exact: true }));
  await portal.first().waitFor({ state: "visible", timeout: 12000 });
  actions.push(slug === "glass-acrylic" ? "countdown" : "palace");
}

async function clickActionable(locator, timeout = 2500) {
  try {
    await locator.click({ timeout, trial: true });
    await locator.click({ timeout });
    return true;
  } catch {
    return false;
  }
}

async function dismissCookie(page, actions) {
  const cookie = page.getByRole("button", { name: /essential only|essentiels uniquement|仅必要/i });
  if (!(await visible(cookie.first()))) return false;
  const clicked = await clickActionable(cookie.first(), 2500);
  if (!clicked) return false;
  actions.push("cookie");
  await cookie.waitFor({ state: "hidden", timeout: 3000 }).catch(() => {});
  return true;
}

async function submitReply(page, guestName, actions) {
  const choice = page.getByTestId("rsvp-choice-ACCEPTED");
  const reply = page.getByTestId("invitation-guest-reply");
  const dock = page.getByRole("button", { name: "RSVP", exact: true });
  const feedback = page.getByTestId("rsvp-guest-feedback");
  await dismissCookie(page, actions);
  if (!(await choice.isVisible().catch(() => false))) {
    const replied = await clickActionable(reply, 8000);
    if (replied) actions.push("reply");
    else if (await clickActionable(dock.first(), 8000)) actions.push("dock-rsvp");
    await dismissCookie(page, actions);
    await page.waitForTimeout(600);
  }
  const acceptFallback = page.getByRole("button", { name: /^Accept$/i }).first();
  if (!(await choice.isVisible().catch(() => false)) && (await visible(acceptFallback))) {
    await clickVisible(acceptFallback, 8000);
    actions.push("accept-fallback");
    await feedback.waitFor({ state: "visible", timeout: 8000 });
    actions.push("confirmed");
    return;
  }
  await choice.waitFor({ state: "visible", timeout: 15000 });
  const name = page.locator("#rsvp input").first();
  const current = await name.inputValue().catch(() => guestName);
  if (current.trim() === "") {
    await name.fill(guestName);
    actions.push("name");
  }
  await choice.click({ timeout: 8000 });
  actions.push("accept");
  await feedback.waitFor({ state: "visible", timeout: 8000 });
  actions.push("confirmed");
}

const results = [];
for (const item of templates) {
  const context = await browser.newContext({
    viewport,
    hasTouch: touch,
    isMobile: touch,
    userAgent: userAgents[view],
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  await context.addInitScript(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem("celeventic_cookie_consent", "essential");
    } catch {
      /* ignore */
    }
    document.addEventListener(
      "click",
      (event) => {
        const target = event.target instanceof Element ? event.target.closest("button, a") : null;
        document.documentElement.dataset.lastClick = target
          ? `${target.getAttribute("data-testid") || ""}|${(target.getAttribute("aria-label") || target.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40)}`
          : "none";
      },
      true
    );
  });
  await context.tracing.start({ screenshots: true, snapshots: true });
  const page = await context.newPage();
  const posts = [];
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 180));
  });
  page.on("pageerror", (error) => {
    consoleErrors.push(String(error?.message || error).slice(0, 180));
  });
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
    run: manifest.run,
    http: 0,
    actions: [],
    posts: [],
    db: "",
    error: "",
  };
  try {
    const response = await page.goto(`${base}${item.invitePath}`, {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    record.http = response?.status() ?? 0;
    await clearIntro(page, record.actions);
    await dismissCookie(page, record.actions);
    await finishCeremony(page, item.slug, record.actions);
    await submitReply(page, item.guestName, record.actions);
    record.posts = posts;
    record.db = guestStatus(item.slug);
    record.console = consoleErrors.slice(0, 8);
    const shot = `${outDir}/${item.slug}-${mode}-${view}.png`;
    await page.screenshot({ path: shot, fullPage: false }).catch(() => {});
    record.screenshot = shot;
    await context.tracing.stop().catch(() => {});
  } catch (error) {
    record.error = error instanceof Error ? error.message.split("\n")[0] : "failed";
    record.posts = posts;
    record.db = guestStatus(item.slug);
    record.console = consoleErrors.slice(0, 8);
    record.expected = "reply or accept after the ceremony control";
    record.hits = await page.evaluate(() => {
      function describe(el) {
        if (!el) return null;
        const style = getComputedStyle(el);
        return {
          tag: el.tagName,
          test: el.getAttribute("data-testid"),
          aria: el.getAttribute("aria-label"),
          text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 48),
          pe: style.pointerEvents,
          z: style.zIndex,
        };
      }
      const nodes = ["[data-testid='invitation-guest-reply']", "[data-testid='rsvp-choice-ACCEPTED']"];
      const targets = nodes.map((selector) => {
        const el = document.querySelector(selector);
        if (!el) return { selector, missing: true };
        const rect = el.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        return { selector, top: Math.round(rect.top), h: Math.round(rect.height), hit: describe(document.elementFromPoint(x, y)) };
      });
      const y = window.innerHeight - 24;
      const scene = document.querySelector("[data-inv-scroller] [id]");
      return {
        targets,
        scene: scene?.id ?? "",
        lastClick: document.documentElement.dataset.lastClick ?? "",
        bottom: describe(document.elementFromPoint(window.innerWidth - 180, y)),
        buttons: [...document.querySelectorAll("button")]
          .filter((button) => {
            const style = getComputedStyle(button);
            const rect = button.getBoundingClientRect();
            return style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
          })
          .slice(0, 12)
          .map((button) =>
            (button.getAttribute("aria-label") || button.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40)
          ),
        overlays: [...document.querySelectorAll("body *")]
          .filter((node) => {
            const style = getComputedStyle(node);
            if (style.position !== "fixed") return false;
            const z = Number.parseInt(style.zIndex, 10);
            const rect = node.getBoundingClientRect();
            return z >= 80 && rect.width > window.innerWidth * 0.6 && rect.height > window.innerHeight * 0.6;
          })
          .slice(0, 6)
          .map((node) => `${node.tagName}.${node.className.toString().slice(0, 48)} z=${getComputedStyle(node).zIndex}`),
      };
    }).catch(() => null);
    const shot = `${outDir}/${item.slug}-${mode}-${view}.png`;
    const trace = `${outDir}/${item.slug}-${mode}-${view}.zip`;
    await page.screenshot({ path: shot, fullPage: false }).catch(() => {});
    await context.tracing.stop({ path: trace }).catch(() => {});
    record.screenshot = shot;
    record.trace = trace;
  }
  results.push(record);
  console.log(
    `${item.slug} http=${record.http} db=${record.db || "?"} posts=${record.posts.join(",") || "-"} actions=${record.actions.join(">")}${record.error ? ` error=${record.error}` : ""}`
  );
  if (record.hits) console.log(JSON.stringify(record.hits));
  await context.close();
}

const summaryPath = `${outDir}/ceremony-${mode}-${view}.json`;
fs.writeFileSync(summaryPath, JSON.stringify({ run: manifest.run, mode, view, results }, null, 2));
const failed = results.filter((row) => row.db !== "ACCEPTED" || !row.posts.includes(200));
console.log(`SUMMARY ${mode}/${view} run=${manifest.run} ok=${results.length - failed.length}/${results.length}`);
await browser.close();
process.exit(failed.length === 0 ? 0 : 1);
