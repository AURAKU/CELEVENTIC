/**
 * Isolated private-media scan worker.
 * Marks CLEAN only after ClamAV returns OK. Never serves files. Never touches production.
 */
import { prisma } from "../src/lib/prisma";
import {
  assertScanWorkerIsolation,
  processPendingMediaScans,
} from "../src/lib/ecosystem/media-scan-processor";
import { pingMediaScanner } from "../src/lib/ecosystem/media-scanner";

const once = process.argv.includes("--once");
const intervalMs = Math.max(1_000, Number(process.env.MEDIA_SCAN_INTERVAL_MS ?? 3_000) || 3_000);
const batchSize = Math.max(1, Math.min(25, Number(process.env.MEDIA_SCAN_BATCH ?? 10) || 10));

assertScanWorkerIsolation();

async function tick() {
  const ping = await pingMediaScanner();
  if (!ping.available) {
    console.error(
      JSON.stringify({
        ok: false,
        scannerAvailable: false,
        error: ping.error ?? "scanner_unavailable",
        failClosed: true,
      })
    );
    return;
  }
  const result = await processPendingMediaScans(batchSize);
  if (result.processed > 0) {
    console.log(JSON.stringify({ ok: true, ...result, scannerVersion: ping.version ?? null }));
  }
}

async function main() {
  await tick();
  if (once) {
    await prisma.$disconnect();
    return;
  }
  const timer = setInterval(() => {
    void tick().catch((error) => {
      console.error(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : "tick_failed" }));
    });
  }, intervalMs);
  const shutdown = async () => {
    clearInterval(timer);
    await prisma.$disconnect().catch(() => undefined);
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

void main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await prisma.$disconnect().catch(() => undefined);
  process.exit(1);
});
