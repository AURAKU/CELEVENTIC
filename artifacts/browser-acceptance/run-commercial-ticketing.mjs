/**
 * Public sales + guest free multi-ticket purchase on isolated server.
 * Does not print tokens or retrieval keys.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const base = process.env.ACCEPT_BASE ?? "http://127.0.0.1:3126";
const databaseUrl = process.env.DATABASE_URL ?? "";
if (!databaseUrl.includes("/tmp/browser-invite.db")) {
  throw new Error("refusing browser ticketing outside /tmp/browser-invite.db");
}

const outDir = "/tmp/browser-acceptance";
fs.mkdirSync(outDir, { recursive: true });

async function seed() {
  const run = randomUUID().slice(0, 8);
  process.env.DATABASE_URL = databaseUrl;
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  const organizer = await prisma.user.create({
    data: { name: `Browser Tick ${run}`, email: `bt-${run}@example.test`, status: "ACTIVE" },
  });
  const event = await prisma.event.create({
    data: {
      slug: `browser-ticketing-${run}`,
      title: `Browser Ticketing ${run}`,
      eventType: "CONCERT",
      hostName: "Browser Host",
      startDate: new Date(Date.now() + 6 * 86400000),
      status: "PUBLISHED",
      isPublic: true,
      organizerId: organizer.id,
    },
  });
  const ticket = await prisma.ticket.create({
    data: {
      eventId: event.id,
      name: "General Admission",
      type: "FREE",
      price: 0,
      maxQuantity: 20,
      status: "PAID",
      inventoryState: "ON_SALE",
      offerClass: "GENERAL_ADMISSION",
    },
  });
  await prisma.$disconnect();
  return { slug: event.slug, ticketId: ticket.id, run };
}

const seedMeta = await seed();
const report = { slug: seedMeta.slug, run: seedMeta.run, views: [], posts: [], error: "" };

const viewports = [
  { name: "desktop", width: 1280, height: 800, touch: false },
  { name: "mobile", width: 390, height: 844, touch: true },
];

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

for (const view of viewports) {
  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height },
    hasTouch: view.touch,
    isMobile: view.touch,
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem("celeventic_cookie_consent", "essential");
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  const posts = [];
  page.on("response", (response) => {
    if (response.url().includes("/api/tickets") && response.request().method() === "POST") {
      posts.push(response.status());
    }
  });
  try {
    const response = await page.goto(`${base}/events/${seedMeta.slug}`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    const cookie = page.getByRole("button", { name: /essential only/i });
    if (await cookie.isVisible().catch(() => false)) await cookie.click({ timeout: 4000 });
    await page.getByRole("heading", { name: "Get Tickets" }).waitFor({ state: "visible", timeout: 15000 });
    const fields = page.locator("form input");
    await fields.nth(0).fill("Browser Guest");
    await fields.nth(1).fill(`browser-guest-${seedMeta.run}@example.test`);
    await fields.nth(3).fill("3");
    const submit = page.getByRole("button", { name: /free tickets|get free/i });
    const waitPost = page.waitForResponse(
      (response) => response.url().includes("/api/tickets") && response.request().method() === "POST",
      { timeout: 20000 }
    );
    if (view.touch) await submit.tap({ timeout: 8000 });
    else await submit.click({ timeout: 8000 });
    const postResponse = await waitPost;
    posts.push(postResponse.status());
    await page.waitForTimeout(800);
    const shot = `${outDir}/commercial-ticketing-${view.name}-${seedMeta.run}.png`;
    await page.screenshot({ path: shot, fullPage: false });
    report.views.push({
      view: view.name,
      http: response?.status() ?? 0,
      posts: [...posts],
      shot,
    });
  } catch (error) {
    report.error = error instanceof Error ? error.message.split("\n")[0] : "failed";
  }
  await context.close();
}

await browser.close();

const paid = execFileSync(
  "/home/celeadmin/.local/bin/sqlite3",
  ["/tmp/browser-invite.db", `SELECT COUNT(*) FROM ticket_orders o JOIN events e ON e.id=o.eventId WHERE e.slug='${seedMeta.slug}' AND o.status='PAID';`],
  { encoding: "utf8" }
).trim();
const creds = execFileSync(
  "/home/celeadmin/.local/bin/sqlite3",
  ["/tmp/browser-invite.db", `SELECT COUNT(*) FROM qr_codes q JOIN events e ON e.id=q.eventId WHERE e.slug='${seedMeta.slug}' AND q.type='ticket';`],
  { encoding: "utf8" }
).trim();

report.dbPaidOrders = Number(paid);
report.dbCredentials = Number(creds);
const summaryPath = `${outDir}/commercial-ticketing-${seedMeta.run}.json`;
fs.writeFileSync(summaryPath, JSON.stringify(report, null, 2));
const ok =
  report.views.length === 2 &&
  report.views.every((row) => row.http === 200 && row.posts.includes(201)) &&
  report.dbPaidOrders >= 1 &&
  report.dbCredentials >= 3 &&
  !report.error;
console.log(`SUMMARY commercial-ticketing run=${seedMeta.run} ok=${ok} paid=${report.dbPaidOrders} creds=${report.dbCredentials}`);
console.log(summaryPath);
process.exit(ok ? 0 : 1);