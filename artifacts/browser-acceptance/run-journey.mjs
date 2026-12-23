/**
 * Seating, authorized scanner admission, duplicate rejection, photo, thank-you.
 * Does not print tokens or passwords.
 */
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const base = process.env.ACCEPT_BASE ?? "http://127.0.0.1:3126";
const manifest = JSON.parse(fs.readFileSync("/tmp/browser-manifests/journey.json", "utf8"));
const scanner = JSON.parse(fs.readFileSync("/tmp/browser-scanner.json", "utf8"));
const outDir = "/tmp/browser-acceptance";
fs.mkdirSync(outDir, { recursive: true });

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);
fs.writeFileSync("/tmp/browser-acceptance/guest-photo.png", png);

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
await context.addInitScript(() => {
  try {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("celeventic_cookie_consent", "essential");
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
await page.route("**/*", (route) => {
  const url = route.request().url();
  if (/^https?:\/\/(www\.)?celeventic\.com/.test(url)) {
    return route.continue({ url: url.replace(/^https?:\/\/(www\.)?celeventic\.com/, base) });
  }
  return route.continue();
});

const report = { run: manifest.run, seats: [], login: "", admit: [], upload: "", thankYou: "" };

execFileSync("/home/celeadmin/.local/bin/sqlite3", ["/tmp/browser-invite.db", `
  INSERT INTO event_admission_settings (
    id, eventId, qrAdmissionEnabled, qrRequiredForEntry, manualCodeEnabled, manualCodeLength,
    offlineAdmissionEnabled, displayPassOnInvitation, allowPassDownload, allowPassPrint,
    showPartySizeOnPass, showTableOnPass, showSeatOnPass, hideSeatingUntilAdmitted,
    createdAt, updatedAt
  )
  SELECT
    'browser-adm-' || substr(e.id, -12), e.id, 1, 1, 1, 4,
    1, 1, 1, 1,
    1, 0, 0, 1,
    datetime('now'), datetime('now')
  FROM events e
  WHERE e.slug LIKE '%-${manifest.run}'
    AND NOT EXISTS (SELECT 1 FROM event_admission_settings s WHERE s.eventId = e.id);
  UPDATE event_admission_settings
  SET qrAdmissionEnabled = 1, updatedAt = datetime('now')
  WHERE eventId IN (SELECT id FROM events WHERE slug LIKE '%-${manifest.run}');
`]);

async function dismissCookie() {
  const cookie = page.getByRole("button", { name: /essential only|essentiels uniquement|仅必要/i });
  if (await cookie.first().isVisible().catch(() => false)) {
    await cookie.first().click({ timeout: 3000 }).catch(() => {});
  }
}

async function dismissTermsGate() {
  const accept = page.getByRole("button", { name: /I Accept the Updated Terms/i });
  const visible = await accept
    .first()
    .waitFor({ state: "visible", timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  if (!visible) return;
  await accept.first().click();
  await accept.first().waitFor({ state: "hidden", timeout: 15000 });
}

function livePassCode(eventId) {
  if (!/^c[a-z0-9]{20,}$/i.test(eventId)) throw new Error("unexpected event id");
  return execFileSync(
    "/home/celeadmin/.local/bin/sqlite3",
    ["/tmp/browser-invite.db", `select code from guest_passes where eventId='${eventId}' limit 1`],
    { encoding: "utf8" }
  ).trim();
}

function liveSeatPath(eventId) {
  if (!/^c[a-z0-9]{20,}$/i.test(eventId)) throw new Error("unexpected event id");
  const token = execFileSync(
    "/home/celeadmin/.local/bin/sqlite3",
    ["/tmp/browser-invite.db", `select qrToken from guests where eventId='${eventId}' limit 1`],
    { encoding: "utf8" }
  ).trim();
  if (!token) throw new Error("missing live seat token");
  return `/seat/${token}`;
}

async function openPage(url) {
  try {
    return await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!/ERR_EMPTY_RESPONSE|ERR_CONNECTION_REFUSED|Timeout/.test(message)) throw error;
    await page.waitForTimeout(2500);
    return page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
  }
}

for (const item of manifest.templates) {
  const response = await openPage(base + liveSeatPath(item.eventId));
  await dismissCookie();
  const stage = page.getByTestId("seating-reception-stage");
  const ready = await stage.waitFor({ state: "visible", timeout: 20000 }).then(() => true).catch(() => false);
  const text = ready ? await stage.innerText() : await page.locator("body").innerText().catch(() => "");
  const table = /table\s*4/i.test(text);
  report.seats.push({
    slug: item.slug,
    http: response?.status() ?? 0,
    table,
    seat: /seat\s*2/i.test(text),
  });
  console.log(`seat ${item.slug} http=${response?.status() ?? 0} table=${table} stage=${ready}`);
}

const first = manifest.templates[0];
await openPage(`${base}/auth/login?callbackUrl=${encodeURIComponent(`/dashboard/qr-admission?eventId=${first.eventId}`)}`);
await page.waitForResponse((response) => response.url().includes("/api/auth/session"), { timeout: 20000 }).catch(() => {});
await page.locator("#identifier").waitFor({ state: "visible", timeout: 20000 });

async function fillLogin() {
  await page.locator("#identifier").fill("");
  await page.locator("#identifier").fill(scanner.email);
  await page.locator("#password").fill("");
  await page.locator("#password").fill(scanner.password);
  await page.waitForTimeout(300);
  const identifier = await page.locator("#identifier").inputValue();
  const password = await page.locator("#password").inputValue();
  return identifier === scanner.email && password.length > 0;
}

let filled = false;
for (let attempt = 0; attempt < 3 && !filled; attempt += 1) {
  filled = await fillLogin();
}
report.login = `filled=${filled}`;
const signedIn = page.waitForResponse(
  (response) => response.url().includes("/api/auth/callback/credentials") && response.request().method() === "POST",
  { timeout: 30000 }
);
await page.getByRole("button", { name: /^Sign In$/i }).click();
const authResponse = await signedIn.catch(() => null);
report.login += ` auth=${authResponse?.status() ?? 0}`;
await page.waitForFunction(() => window.location.pathname.startsWith("/dashboard"), { timeout: 20000 }).catch(() => {});
report.login += ` path=${new URL(page.url()).pathname}`;
if (!page.url().includes("/dashboard")) {
  const message = await page.locator("form").innerText().catch(() => "");
  report.login += ` form=${message.replace(/\s+/g, " ").slice(0, 120)}`;
  await page.screenshot({ path: "/tmp/browser-acceptance/journey-login.png" });
}
console.log(`login ${report.login}`);

if (!page.url().includes("qr-admission")) {
  await openPage(`${base}/dashboard/qr-admission?eventId=${first.eventId}`);
}
await dismissCookie();
await dismissTermsGate();
const manual = page.getByPlaceholder("4/6-digit code, token, or verify URL");
await manual.waitFor({ state: "visible", timeout: 20000 });
async function scanPass() {
  const dialog = page.getByRole("dialog");
  const nextGuest = page.getByRole("button", { name: /^Scan next guest$/i });
  if (await nextGuest.isVisible().catch(() => false)) {
    await nextGuest.click();
    await nextGuest.waitFor({ state: "hidden", timeout: 8000 });
  }
  await manual.click();
  await manual.fill("");
  const passInput = livePassCode(first.eventId) || first.passToken;
  await manual.pressSequentially(passInput, { delay: 5 });
  await page.waitForFunction(
    () => {
      const btn = [...document.querySelectorAll("button")].find((el) =>
        /verify & check in/i.test(el.textContent || "")
      );
      return btn instanceof HTMLButtonElement && !btn.disabled;
    },
    { timeout: 15000 }
  );
  let apiNote = "";
  const onResponse = async (response) => {
    if (!response.url().includes("/api/admission/admit") || response.request().method() !== "POST") return;
    const payload = await response.json().catch(() => ({}));
    const outcome = payload?.data?.decision?.outcome ?? "";
    const reason = payload?.data?.decision?.reason ?? "";
    if (outcome) apiNote = `${outcome} ${reason}`;
  };
  page.on("response", onResponse);
  try {
    await verify.click();
    await dialog.waitFor({ state: "visible", timeout: 20000 });
    const admitNow = dialog.getByRole("button", { name: /^Admit / });
    const confirmNow = dialog.getByRole("button", { name: /Confirm admit/i });
    if (await admitNow.first().isVisible().catch(() => false)) await admitNow.first().click();
    else if (await confirmNow.isVisible().catch(() => false)) await confirmNow.click();
    const headline = dialog.getByText(/Guest admitted|guests admitted|Already admitted|Admission denied|Needs review|Attention required/);
    await headline.first().waitFor({ state: "visible", timeout: 20000 });
    await page.waitForTimeout(300);
    const visible = (await headline.first().innerText()).replace(/\s+/g, " ").trim();
    if (/ALREADY_ADMITTED|DUPLICATE_BLOCKED/i.test(apiNote)) return "Already admitted";
    return visible;
  } finally {
    page.off("response", onResponse);
  }
}

const verify = page.getByRole("button", { name: /Verify & check in/i });
await verify.waitFor({ state: "visible", timeout: 10000 });
const firstScan = await scanPass();
report.admit.push(/guest admitted|guests admitted/i.test(firstScan) ? "recorded" : firstScan);
console.log(`admit-1 ${report.admit[0]}`);
const secondScan = await scanPass();
report.admit.push(/already admitted/i.test(secondScan) ? "duplicate-rejected" : secondScan);
console.log(`admit-2 ${report.admit[1]}`);

const uploadResponse = await openPage(base + first.uploadPath);
await dismissCookie();
await page.getByText(/Add photos|Photo uploads are closed|uploads are closed/i).first().waitFor({
  state: "visible",
  timeout: 20000,
});
const name = page.getByLabel(/your name/i);
if (await name.isVisible().catch(() => false)) await name.fill(first.guestName);
const consent = page.locator("#consent");
if (await consent.count()) {
  await consent.scrollIntoViewIfNeeded();
  await consent.check();
}
await page.locator('input[type="file"]').first().setInputFiles("/tmp/browser-acceptance/guest-photo.png");
const share = page.getByRole("button", { name: "Share selected photos" });
await share.waitFor({ state: "visible", timeout: 20000 });
await share.click();
const received = page.getByText(/memories received|album/i).first();
const receivedOk = await received.waitFor({ state: "visible", timeout: 20000 }).then(() => true).catch(() => false);
const uploadBody = await page.locator("body").innerText().catch(() => "");
report.upload = `http=${uploadResponse?.status() ?? 0} shared=${receivedOk} closed=${/uploads are closed/i.test(uploadBody)}`;
console.log(`upload ${report.upload}`);

const thanks = await page.goto(base + first.thankYouPath, { waitUntil: "domcontentloaded", timeout: 90000 });
await dismissCookie();
await page.getByText(/^Loading/i).waitFor({ state: "hidden", timeout: 20000 }).catch(() => {});
const thanksBody = await page.locator("body").innerText({ timeout: 15000 }).catch(() => "");
report.thankYou = `http=${thanks?.status() ?? 0} text=${thanksBody.trim().length > 20}`;
console.log(`thanks ${report.thankYou}`);

fs.writeFileSync(`${outDir}/journey-${manifest.run}.json`, JSON.stringify(report, null, 2));
await browser.close();
const failed =
  report.seats.some((seat) => seat.http !== 200 || !seat.table) ||
  report.admit.join(",") !== "recorded,duplicate-rejected" ||
  !report.thankYou.startsWith("http=200");
process.exit(failed ? 1 : 0);
