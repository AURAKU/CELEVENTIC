/**
 * Paid sandbox checkout browser harness for the already-running 127.0.0.1:3107 server.
 * It does not restart that server, skip terms consent, or force-click an overlay.
 *
 * Every exit, including a timeout or assertion failure, writes a sanitized result to
 * artifacts/ticket-acceptance/sandbox-checkout-result.json and returns a nonzero status on failure.
 *
 * Playwright starts only when MemAvailable is at least 8192 MiB and swap used is at most 2048 MiB.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const require = createRequire("/home/celeadmin/apps/celeventic-integration/package.json");

export const CHECKOUT_RESULT_RELATIVE = "artifacts/ticket-acceptance/sandbox-checkout-result.json";
export const NAV_MS = 20000;
export const ACTION_MS = 15000;

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /(?:\+\d{8,15}|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b)/g;
const HEX64 = /\b[a-f0-9]{64}\b/gi;
const SECRET_QUERY = /([?&#](?:key|token|retrievalKey|password)=)[^&\s"#]+/gi;

export function sanitizeText(value, extraSecrets = []) {
  let text = String(value ?? "");
  for (const secret of extraSecrets) {
    if (typeof secret === "string" && secret.length >= 4) text = text.split(secret).join("[redacted]");
  }
  return text
    .replace(EMAIL, "[email]")
    .replace(SECRET_QUERY, "$1[redacted]")
    .replace(HEX64, "[token]")
    .replace(PHONE, "[phone]");
}

export function sanitizeCheckoutRecord(value, extraSecrets = []) {
  if (typeof value === "string") return sanitizeText(value, extraSecrets);
  if (typeof value === "number" || typeof value === "boolean" || value == null) return value;
  if (Array.isArray(value)) return value.map((item) => sanitizeCheckoutRecord(item, extraSecrets));
  if (typeof value === "object") {
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      if (key === "secrets") continue;
      if (/password|retrievalKey|secret|token|email|phone/i.test(key)) {
        out[key] = "[redacted]";
        continue;
      }
      out[key] = sanitizeCheckoutRecord(item, extraSecrets);
    }
    return out;
  }
  return null;
}

export function writeCheckoutResult(file, record, extraSecrets = []) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const safe = sanitizeCheckoutRecord(record, extraSecrets);
  fs.writeFileSync(file, `${JSON.stringify(safe, null, 2)}\n`);
  return safe;
}

export function memoryGate(freeText) {
  const mem = freeText.split("\n").find((line) => line.startsWith("Mem:"));
  const swap = freeText.split("\n").find((line) => line.startsWith("Swap:"));
  const availableMiB = Number(mem?.trim().split(/\s+/)[6]);
  const swapUsedMiB = Number(swap?.trim().split(/\s+/)[2]);
  return {
    availableMiB,
    swapUsedMiB,
    allowed: availableMiB >= 8192 && swapUsedMiB <= 2048,
  };
}

export function recordCheckoutAttempt(file, state, error) {
  const timeoutLocation = error?.name === "TimeoutError" ? state.lastAction : state.timeoutLocation ?? null;
  return writeCheckoutResult(
    file,
    {
      ok: !error,
      exitCode: error ? 1 : 0,
      lastAction: state.lastAction ?? "start",
      pageUrl: state.pageUrl ?? null,
      redirects: (state.redirects ?? []).slice(-20),
      failedRequests: (state.failedRequests ?? []).slice(-20),
      consoleErrors: (state.consoleErrors ?? []).slice(-20),
      timeoutLocation,
      cookieHostBounce: state.cookieHostBounce === true,
      memory: state.memory ?? null,
      steps: state.steps ?? {},
      errorName: error?.name ?? null,
      errorMessage: error ? String(error.message ?? "") : null,
    },
    state.secrets ?? []
  );
}

function pushCapped(list, item) {
  list.push(item);
  if (list.length > 20) list.shift();
}

function attachPage(page, state) {
  page.setDefaultTimeout(ACTION_MS);
  page.setDefaultNavigationTimeout(NAV_MS);
  page.on("framenavigated", (frame) => {
    if (frame !== page.mainFrame()) return;
    const url = frame.url();
    state.pageUrl = url;
    pushCapped(state.redirects, url);
    try {
      const host = new URL(url).hostname;
      if (host === "localhost") state.cookieHostBounce = true;
    } catch {
      /* ignore non-url frames */
    }
  });
  page.on("response", (response) => {
    if (response.status() < 400) return;
    let pathname = response.url();
    try {
      pathname = new URL(response.url()).pathname;
    } catch {
      /* keep the raw url for sanitizing */
    }
    pushCapped(state.failedRequests, { status: response.status(), path: pathname });
  });
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    pushCapped(state.consoleErrors, message.text());
  });
  page.on("pageerror", (error) => {
    pushCapped(state.consoleErrors, error.message);
  });
}

async function clickIfVisible(page, name) {
  const button = page.getByRole("button", { name }).first();
  if (!(await button.isVisible().catch(() => false))) return false;
  await button.click({ timeout: ACTION_MS });
  return true;
}

async function acceptVisibleConsent(page, state) {
  state.lastAction = "cookie-consent";
  const cookies = await clickIfVisible(page, /Essential Only/i);
  state.steps.cookieConsentClicked = cookies;
  state.lastAction = "terms-consent";
  const terms = await clickIfVisible(page, /I Accept the Updated Terms & Privacy Policy/i);
  state.steps.termsAccepted = terms;
  if (terms) {
    await page.getByRole("button", { name: /I Accept the Updated Terms & Privacy Policy/i }).first().waitFor({
      state: "hidden",
      timeout: ACTION_MS,
    });
  }
}

function assertNoProvider(text) {
  if (/paystack\.com|hubtel|flutterwave|stripe\.com/i.test(text)) {
    throw new Error("A live provider host appeared in the checkout page");
  }
}

async function buy(page, base, fixture, state, { email, name, quantity }) {
  state.lastAction = "open-public-event";
  await page.goto(`${base}/events/${fixture.slug}`, { waitUntil: "domcontentloaded", timeout: NAV_MS });
  await acceptVisibleConsent(page, state);
  state.lastAction = "choose-ticket";
  await page.getByTestId("buy-tickets").waitFor({ timeout: ACTION_MS });
  await page.locator("#buyer-name").fill(name);
  await page.locator("#buyer-email").fill(email);
  await page.locator("#buyer-quantity").fill(String(quantity));
  state.lastAction = "continue-to-sandbox-checkout";
  await page.getByRole("button", { name: "Continue to sandbox checkout" }).click({ timeout: ACTION_MS });
  await page.waitForURL(/\/tickets\/checkout\/CEV-SBX-/, { timeout: NAV_MS });
  if (state.cookieHostBounce) throw new Error("Checkout left 127.0.0.1 for localhost");
  state.lastAction = "checkout-loaded";
  await page.getByTestId("checkout-amount").waitFor({ timeout: ACTION_MS });
  assertNoProvider(await page.locator("body").innerText());
  return page.url().split("?")[0];
}

async function runJourney(browser, base, fixture, state, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  attachPage(page, state);
  const label = viewport.width < 800 ? "mobile" : "desktop";

  state.lastAction = `${label}-fail`;
  await buy(page, base, fixture, state, { email: `fail-${label}@example.test`, name: "Fail Guest", quantity: 1 });
  await page.getByTestId("checkout-fail").click({ timeout: ACTION_MS });
  await page.getByText("No tickets were issued for this payment.").waitFor({ timeout: ACTION_MS });
  state.steps[`${label}Fail`] = {
    paymentFailed: (await page.getByTestId("checkout-summary").innerText()).includes("FAILED"),
    issued: await page.getByTestId("checkout-serial").count(),
  };

  state.lastAction = `${label}-cancel`;
  await buy(page, base, fixture, state, { email: `cancel-${label}@example.test`, name: "Cancel Guest", quantity: 1 });
  await page.getByTestId("checkout-cancel").click({ timeout: ACTION_MS });
  await page.getByText("Reservation cancelled. No tickets were issued.").waitFor({ timeout: ACTION_MS });
  state.steps[`${label}Cancel`] = {
    cancelled: (await page.getByTestId("checkout-receipt").innerText()).includes("CANCELLED"),
    issued: await page.getByTestId("checkout-serial").count(),
  };

  state.lastAction = `${label}-return-url`;
  const paidUrl = await buy(page, base, fixture, state, {
    email: `guest-${label}@example.test`,
    name: "Guest Buyer",
    quantity: 2,
  });
  await page.goto(`${paidUrl}?payment=success`, { waitUntil: "domcontentloaded", timeout: NAV_MS });
  await page.getByText("Opening this address did not confirm payment.").waitFor({ timeout: ACTION_MS });
  const beforePay = await page.getByTestId("checkout-summary").innerText();
  state.steps[`${label}Return`] = {
    stillPending: beforePay.includes("PENDING"),
    issued: await page.getByTestId("checkout-serial").count(),
  };
  state.lastAction = `${label}-pay`;
  await page.getByTestId("checkout-pay").click({ timeout: ACTION_MS });
  await page.getByText("2 tickets issued.").waitFor({ timeout: ACTION_MS });
  state.steps[`${label}Paid`] = {
    issued: await page.getByTestId("checkout-serial").count(),
    providerNo: (await page.getByTestId("checkout-receipt").innerText()).includes("Provider contacted: no"),
  };

  state.lastAction = `${label}-guest-retrieve`;
  await page.getByRole("link", { name: "Retrieve guest tickets" }).click({ timeout: ACTION_MS });
  await page.waitForURL(/\/tickets\/guest/, { timeout: NAV_MS });
  await page.getByTestId("ticket-serial").first().waitFor({ timeout: ACTION_MS });
  const guestUrl = new URL(page.url());
  state.steps[`${label}Retrieve`] = {
    serials: await page.getByTestId("ticket-serial").count(),
    keyInUrl: guestUrl.searchParams.has("key") || guestUrl.searchParams.has("retrievalKey"),
  };
  await context.close();
}

async function signIn(page, base, fixture, state, email, callbackPath) {
  state.lastAction = "sign-in";
  await page.goto(`${base}/auth/login?callbackUrl=${encodeURIComponent(callbackPath)}`, {
    waitUntil: "domcontentloaded",
    timeout: NAV_MS,
  });
  await page.locator("#identifier").fill(email);
  await page.locator("#password").fill(fixture.password);
  await page.getByRole("button", { name: /^Sign In$/i }).click({ timeout: ACTION_MS });
  await page.waitForURL((url) => !url.pathname.startsWith("/auth/login"), { timeout: NAV_MS });
  await acceptVisibleConsent(page, state);
  if (state.cookieHostBounce || new URL(page.url()).hostname === "localhost") {
    state.cookieHostBounce = true;
    throw new Error("Sign-in bounced from 127.0.0.1 to localhost, so the session cookie was not kept");
  }
}

export function isDirectRun(metaUrl, argv1) {
  if (!argv1) return false;
  return metaUrl === pathToFileURL(argv1).href;
}

async function main() {
  const repoRoot = "/home/celeadmin/apps/celeventic-integration";
  const resultFile = path.join(repoRoot, CHECKOUT_RESULT_RELATIVE);
  const state = {
    lastAction: "start",
    pageUrl: null,
    redirects: [],
    failedRequests: [],
    consoleErrors: [],
    timeoutLocation: null,
    cookieHostBounce: false,
    steps: {},
    secrets: [],
    memory: null,
  };
  let error = null;
  let browser = null;
  try {
    state.memory = memoryGate(execFileSync("free", ["-m"], { encoding: "utf8" }));
    if (!state.memory.allowed) {
      state.lastAction = "memory-gate";
      throw new Error("Playwright was not started because available memory or swap is outside the browser gate");
    }
    const running = execFileSync("ps", ["-eo", "args"], { encoding: "utf8" });
    if (/playwright|next build/.test(running)) {
      state.lastAction = "memory-gate";
      throw new Error("Playwright was not started because a browser or next build is already running");
    }
    const fixturePath = "/tmp/ticket-sandbox-browser.json";
    const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
    state.secrets = [fixture.password, fixture.organizerEmail, fixture.buyerEmail, fixture.retrievalKey].filter(Boolean);
    const base = "http://127.0.0.1:3107";
    const { chromium } = require("playwright");
    browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
    await runJourney(browser, base, fixture, state, { width: 1280, height: 800 });
    await runJourney(browser, base, fixture, state, { width: 390, height: 844 });

    const authContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const authPage = await authContext.newPage();
    attachPage(authPage, state);
    await signIn(authPage, base, fixture, state, fixture.buyerEmail, `/events/${fixture.slug}`);
    state.lastAction = "authenticated-checkout";
    await buy(authPage, base, fixture, state, { email: fixture.buyerEmail, name: "Sandbox Buyer", quantity: 1 });
    await authPage.getByTestId("checkout-pay").click({ timeout: ACTION_MS });
    await authPage.getByText("1 ticket issued.").waitFor({ timeout: ACTION_MS });
    state.steps.authenticatedPaid = { issued: await authPage.getByTestId("checkout-serial").count() };
    await authContext.close();

    const orgContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const orgPage = await orgContext.newPage();
    attachPage(orgPage, state);
    await signIn(
      orgPage,
      base,
      fixture,
      state,
      fixture.organizerEmail,
      `/dashboard/tickets?eventId=${fixture.eventId}`
    );
    state.lastAction = "organizer-orders";
    if (!orgPage.url().includes("/dashboard/tickets")) {
      await orgPage.goto(`${base}/dashboard/tickets?eventId=${fixture.eventId}`, {
        waitUntil: "domcontentloaded",
        timeout: NAV_MS,
      });
    }
    await orgPage.getByRole("tab", { name: "Orders" }).click({ timeout: ACTION_MS });
    state.lastAction = "sandbox-refund";
    await orgPage.getByRole("button", { name: "Refund" }).first().click({ timeout: ACTION_MS });
    await orgPage.getByRole("button", { name: "Refund and revoke tickets" }).click({ timeout: ACTION_MS });
    await orgPage.getByText("REFUNDED").first().waitFor({ timeout: ACTION_MS });
    state.steps.refund = { sawRefunded: true };
    state.lastAction = "scanner-admit";
    await orgPage.goto(`${base}/dashboard/qr-admission?eventId=${fixture.eventId}`, {
      waitUntil: "domcontentloaded",
      timeout: NAV_MS,
    });
    if (state.cookieHostBounce || new URL(orgPage.url()).hostname === "localhost") {
      state.cookieHostBounce = true;
      throw new Error("Scanner sign-in bounced from 127.0.0.1 to localhost");
    }
    state.steps.scanner = { reached: orgPage.url().includes("/dashboard/qr-admission") };
    state.lastAction = "done";
    await orgContext.close();
  } catch (caught) {
    error = caught;
    if (caught?.name === "TimeoutError") state.timeoutLocation = state.lastAction;
  } finally {
    if (browser) await browser.close().catch(() => undefined);
    recordCheckoutAttempt(resultFile, state, error);
  }
  if (error) process.exitCode = 1;
}

if (isDirectRun(import.meta.url, process.argv[1])) {
  main().catch((error) => {
    process.exitCode = 1;
    const name = error instanceof Error ? error.name : "Error";
    console.error(name);
  });
}
