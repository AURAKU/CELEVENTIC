#!/usr/bin/env node
/**
 * Headless smoke on private tailnet HTTPS preview. Does not touch :3001.
 * Usage:
 *   CELEVENTIC_PREVIEW_ORIGIN=https://celeventic-dev-01.tailb4e137.ts.net:8443 \
 *     node scripts/a14-preview-tailnet-browser-smoke.mjs
 */
import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const origin = (process.env.CELEVENTIC_PREVIEW_ORIGIN || "").replace(/\/$/, "");
if (!origin) {
  console.error("REFUSE: set CELEVENTIC_PREVIEW_ORIGIN");
  process.exit(2);
}

const outDir =
  process.env.CELEVENTIC_A14_BROWSER_EVIDENCE_DIR ||
  join("artifacts", "assignment-14", "https-origin", "c1e88f98-smoke");
mkdirSync(outDir, { recursive: true });

const report = { origin, capturedAt: new Date().toISOString(), checks: {} };
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ ignoreHTTPSErrors: true });
const page = await context.newPage();

async function visit(name, path, wait = "domcontentloaded") {
  const res = await page.goto(`${origin}${path}`, { waitUntil: wait, timeout: 45000 });
  report.checks[name] = {
    path,
    status: res?.status() ?? null,
    url: page.url(),
    title: await page.title().catch(() => ""),
  };
}

await visit("home", "/");
await visit("login", "/auth/login");
await page.goto(`${origin}/dashboard`, { waitUntil: "domcontentloaded", timeout: 45000 });
report.checks.dashboard_unauth = {
  path: "/dashboard",
  url: page.url(),
  onTailnetLogin: page.url().includes(new URL(origin).host) && /\/auth\/login/.test(page.url()),
  localhostLeak: /localhost/i.test(page.url()),
};

await page.screenshot({ path: join(outDir, "login-page.png"), fullPage: false });

await browser.close();

report.ok =
  report.checks.dashboard_unauth?.onTailnetLogin === true &&
  report.checks.dashboard_unauth?.localhostLeak === false &&
  report.checks.login?.status === 200;

const reportPath = join(outDir, "tailnet-browser-smoke.json");
writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);