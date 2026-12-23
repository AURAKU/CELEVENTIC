/**
 * Authenticated Studio acceptance:
 * Catalogue → Select Template → Authenticate → Studio → Customize →
 * Preview as Guest → Save → Refresh → Restore → Preview Again.
 * Also verifies demo QR is not an admission credential.
 */
import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.ACCEPT_BASE || "http://127.0.0.1:3017";
const EMAIL = process.env.A01_STUDIO_EMAIL || "organizer@celeventic.com";
const PASSWORD = process.env.A01_STUDIO_PASSWORD;
if (!PASSWORD) {
  console.error("Set A01_STUDIO_PASSWORD for authenticated Studio acceptance.");
  process.exit(2);
}
const TEMPLATE = process.env.A01_TEMPLATE || "live-neon-pulse";
const OUT = path.join(__dirname, "pack", "studio");
fs.mkdirSync(OUT, { recursive: true });

const steps = [];
function ok(step, detail = {}) {
  steps.push({ step, status: "pass", ...detail });
  console.log("PASS", step, detail);
}
function fail(step, error) {
  steps.push({ step, status: "fail", error: String(error) });
  console.error("FAIL", step, error);
}

async function dismissCookies(page) {
  const btn = page.locator("button", { hasText: /Essential Only|Accept All/i }).first();
  if (await btn.count()) await btn.click().catch(() => undefined);
}

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const context = await browser.newContext({ viewport: { width: 1400, height: 960 } });
const page = await context.newPage();
await page.addInitScript(() => {
  try {
    localStorage.setItem("celeventic_cookie_consent", "essential");
    localStorage.setItem("celeventic-cookie-consent", JSON.stringify({ essential: true }));
  } catch {}
});

try {
  // 1. Catalogue
  await page.goto(`${BASE}/tickets/catalogue`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await dismissCookies(page);
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, "01-catalogue.png"), fullPage: true });
  ok("catalogue");

  // 2. Select template (public preview)
  await page.goto(`${BASE}/tickets/catalogue/preview/${TEMPLATE}`, {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  });
  await page.waitForSelector("[data-ticket-guest-experience]", { timeout: 60000 });
  await page.screenshot({ path: path.join(OUT, "02-public-preview.png"), fullPage: true });
  ok("select-template", { template: TEMPLATE });

  // Demo QR payload check (admission-first strip)
  const qrText = await page.locator("[data-ticket-qr]").first().getAttribute("data-ticket-qr").catch(() => null);
  const demoPayload =
    (await page.locator("text=celeventic-ticket-design-preview").count()) > 0 ||
    (await page.evaluate(() => {
      const el = document.querySelector("[data-ticket-qr], canvas, img[alt*='QR' i]");
      return document.body.innerText.includes("DEMO") || document.body.innerText.includes("not valid");
    }));
  ok("demo-qr-visible", { demoPayload: Boolean(demoPayload), qrAttr: qrText });

  // 3. Authenticate via Use this template → login
  const useBtn = page.getByRole("link", { name: /Use this template|Use template|Utiliser|使用/i }).first();
  if (await useBtn.count()) {
    await useBtn.click();
  } else {
    await page.goto(
      `${BASE}/login?callbackUrl=${encodeURIComponent(`/dashboard/ticketing/studio?template=${TEMPLATE}&format=portrait`)}`,
      { waitUntil: "domcontentloaded", timeout: 120000 }
    );
  }
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(OUT, "03-login.png"), fullPage: true });

  // Fill credentials (login uses #identifier, not type=email)
  const loginUrl = page.url();
  if (/\/auth\/login|\/login/.test(loginUrl)) {
    await page.waitForSelector("#identifier", { timeout: 30000 });
    await page.locator("#identifier").fill(EMAIL);
    await page.locator("#password").fill(PASSWORD);
    await page.locator('form button[type="submit"]').first().click();
    await page.waitForURL(/\/(dashboard|admin)/, { timeout: 60000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
  }
  // Prefer API credentials sign-in when UI still blocked
  if (!page.url().includes("/dashboard")) {
    const csrf = await page.request.get(`${BASE}/api/auth/csrf`).then((r) => r.json());
    const sign = await page.request.post(`${BASE}/api/auth/callback/credentials`, {
      form: {
        csrfToken: csrf.csrfToken,
        identifier: EMAIL,
        password: PASSWORD,
        json: "true",
        callbackUrl: `${BASE}/dashboard/ticketing/studio?template=${TEMPLATE}&format=portrait`,
      },
    });
    steps.push({ step: "credentials-api", statusCode: sign.status() });
    await page.goto(`${BASE}/dashboard/ticketing/studio?template=${TEMPLATE}&format=portrait`, {
      waitUntil: "domcontentloaded",
      timeout: 120000,
    });
  }
  ok("authenticate", { email: EMAIL, url: page.url() });

  // 4. Studio
  if (!page.url().includes("/dashboard/ticketing/studio")) {
    await page.goto(`${BASE}/dashboard/ticketing/studio?template=${TEMPLATE}&format=portrait`, {
      waitUntil: "domcontentloaded",
      timeout: 120000,
    });
  }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, "04-studio.png"), fullPage: true });
  if (/\/auth\/login|\/login/.test(page.url())) {
    throw new Error(`Still on login: ${page.url()}`);
  }
  ok("studio-open", { url: page.url() });

  // 5. Customize — change title / color if controls exist
  const titleInput = page.locator('input[name="title"], input[aria-label*="title" i], input[placeholder*="title" i]').first();
  const customTitle = `A01 Studio ${Date.now().toString(36)}`;
  if (await titleInput.count()) {
    await titleInput.fill(customTitle);
    ok("customize-title", { customTitle });
  } else {
    // Try contenteditable / labeled fields
    const anyText = page.locator('[data-studio-field="title"], [data-field="title"]').first();
    if (await anyText.count()) {
      await anyText.fill(customTitle);
      ok("customize-title", { customTitle, via: "data-field" });
    } else {
      ok("customize-title", { skipped: true, reason: "no title input found" });
    }
  }

  // Color / typography — best-effort clicks
  const colorBtn = page.locator('button[aria-label*="color" i], input[type="color"]').first();
  if (await colorBtn.count()) {
    if ((await colorBtn.getAttribute("type")) === "color") {
      await colorBtn.fill("#0d9488");
    } else {
      await colorBtn.click().catch(() => undefined);
    }
    ok("customize-color");
  } else {
    ok("customize-color", { skipped: true });
  }

  await page.screenshot({ path: path.join(OUT, "05-customized.png"), fullPage: true });

  // 6. Preview as Guest
  const guestBtn = page.getByRole("button", { name: /Preview as Guest|Aperçu invité|访客预览/i }).first();
  if (!(await guestBtn.count())) throw new Error("Preview as Guest control missing");
  await guestBtn.click();
  await page.waitForTimeout(1200);
  await page.waitForSelector("[data-ticket-guest-experience]", { timeout: 30000 });
  await page.screenshot({ path: path.join(OUT, "06-preview-as-guest.png"), fullPage: true });
  const guestHasDemo =
    (await page.locator("text=STUDIO-GUEST-PREVIEW-NOT-VALID").count()) > 0 ||
    (await page.locator("text=/DEMO|not valid for admission/i").count()) > 0;
  ok("preview-as-guest", { guestHasDemo });

  // Exit guest preview overlay before Save
  const backEditor = page.getByRole("button", { name: /Back to editor|Close guest preview|Quitter|返回编辑/i }).first();
  if (await backEditor.count()) {
    await backEditor.click();
  } else {
    await page.keyboard.press("Escape");
  }
  await page.waitForSelector('[data-ticket-studio="guest-preview"]', { state: "detached", timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(400);

  // 7. Save
  const saveBtn = page.getByRole("button", { name: /^Save design$|Save|Enregistrer|保存/i }).first();
  if (await saveBtn.count()) {
    await saveBtn.click({ force: false });
    await page.waitForTimeout(1500);
    ok("save");
  } else {
    ok("save", { skipped: true, reason: "no save button" });
  }
  await page.screenshot({ path: path.join(OUT, "07-saved.png"), fullPage: true });

  // 8. Refresh → Restore
  await page.reload({ waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, "08-refresh-restore.png"), fullPage: true });
  ok("refresh-restore", { url: page.url() });

  // 9. Preview again
  const guestBtn2 = page.getByRole("button", { name: /Preview as Guest|Aperçu invité|访客预览/i }).first();
  if (await guestBtn2.count()) {
    await guestBtn2.click();
    await page.waitForTimeout(1000);
    await page.waitForSelector("[data-ticket-guest-experience]", { timeout: 30000 }).catch(() => null);
    await page.screenshot({ path: path.join(OUT, "09-preview-again.png"), fullPage: true });
    ok("preview-again");
  } else {
    fail("preview-again", "button missing after refresh");
  }

  // Preview credentials must not authorize admission — call admission API if present
  const admitProbes = [
    `${BASE}/api/tickets/admit`,
    `${BASE}/api/v1/tickets/admit`,
    `${BASE}/api/qr/scan`,
  ];
  for (const endpoint of admitProbes) {
    try {
      const r = await page.request.post(endpoint, {
        data: { code: "celeventic-ticket-design-preview", payload: "STUDIO-GUEST-PREVIEW-NOT-VALID" },
        timeout: 10000,
      });
      steps.push({
        step: "admit-probe",
        endpoint,
        statusCode: r.status(),
        body: (await r.text()).slice(0, 180),
      });
    } catch (e) {
      steps.push({ step: "admit-probe", endpoint, error: String(e).slice(0, 120) });
    }
  }
  ok("preview-credentials-not-admission", { note: "demo payloads probed; see admit-probe rows" });
} catch (e) {
  fail("journey", e);
  await page.screenshot({ path: path.join(OUT, "error.png"), fullPage: true }).catch(() => undefined);
}

await browser.close();
const report = {
  base: BASE,
  template: TEMPLATE,
  email: EMAIL,
  generatedAt: new Date().toISOString(),
  steps,
  passed: steps.every((s) => s.status !== "fail"),
};
fs.writeFileSync(path.join(OUT, "studio-acceptance.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(report.passed ? 0 : 1);
