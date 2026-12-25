import { existsSync, realpathSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import {
  pingMediaScanner,
  scanMediaFile,
  type MediaScanResult,
} from "@/lib/ecosystem/media-scanner";

export function resolvePrivateMediaRoot(): string {
  return path.resolve(
    process.env.PRIVATE_MEDIA_ROOT?.trim() || path.join(process.cwd(), "storage", "private-media")
  );
}

export function resolvePrivateMediaPath(storageKey: string): string | null {
  if (!storageKey || storageKey.includes("\0") || storageKey.includes("..")) {
    return null;
  }
  const root = resolvePrivateMediaRoot();
  const resolved = path.resolve(root, storageKey);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    return null;
  }
  if (!existsSync(resolved)) return resolved;
  try {
    const real = realpathSync(resolved);
    if (real !== root && !real.startsWith(root + path.sep)) return null;
    return real;
  } catch {
    return null;
  }
}

export function assertScanWorkerIsolation(): void {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const mediaRoot = resolvePrivateMediaRoot();
  const haystack = `${databaseUrl}\n${mediaRoot}\n${process.cwd()}`.toLowerCase();
  if (haystack.includes("celeventic-production") || haystack.includes("/apps/celeventic-production")) {
    throw new Error("Refusing to scan production media or the production database.");
  }
}

async function applyScanResult(assetId: string, nextStatus: "CLEAN" | "QUARANTINED" | "BLOCKED", result: MediaScanResult) {
  const updated = await prisma.privateMediaAsset.updateMany({
    where: { id: assetId, scanStatus: "PENDING_SCAN", deletedAt: null },
    data: { scanStatus: nextStatus },
  });
  if (updated.count === 1) {
    await createAuditLog({
      action: "UPDATE",
      entity: "PrivateMediaAsset",
      entityId: assetId,
      details: {
        event: "private_media_scan",
        scanStatus: nextStatus,
        verdict: result.verdict,
        signature: result.signature ?? null,
        detail: result.detail.slice(0, 240),
      },
    });
  }
  return updated.count === 1;
}

export async function processPrivateMediaAssetScan(assetId: string): Promise<{
  id: string;
  scanStatus: string;
  changed: boolean;
  detail: string;
}> {
  const asset = await prisma.privateMediaAsset.findUnique({
    where: { id: assetId },
    select: { id: true, storageKey: true, scanStatus: true, deletedAt: true },
  });
  if (!asset || asset.deletedAt) {
    return { id: assetId, scanStatus: "BLOCKED", changed: false, detail: "missing_asset" };
  }
  if (asset.scanStatus !== "PENDING_SCAN") {
    return { id: asset.id, scanStatus: asset.scanStatus, changed: false, detail: "already_processed" };
  }

  const filePath = resolvePrivateMediaPath(asset.storageKey);
  if (!filePath) {
    const result: MediaScanResult = { verdict: "ERROR", engine: "clamd", detail: "unsafe_storage_key" };
    const changed = await applyScanResult(asset.id, "BLOCKED", result);
    return { id: asset.id, scanStatus: changed ? "BLOCKED" : asset.scanStatus, changed, detail: result.detail };
  }

  try {
    await fs.access(filePath);
  } catch {
    const result: MediaScanResult = { verdict: "ERROR", engine: "clamd", detail: "missing_private_object" };
    const changed = await applyScanResult(asset.id, "BLOCKED", result);
    return { id: asset.id, scanStatus: changed ? "BLOCKED" : asset.scanStatus, changed, detail: result.detail };
  }

  const ping = await pingMediaScanner();
  if (!ping.available) {
    return {
      id: asset.id,
      scanStatus: "PENDING_SCAN",
      changed: false,
      detail: ping.error ?? "scanner_unavailable",
    };
  }

  const result = await scanMediaFile(filePath);
  if (result.verdict === "CLEAN") {
    const changed = await applyScanResult(asset.id, "CLEAN", result);
    return { id: asset.id, scanStatus: changed ? "CLEAN" : "PENDING_SCAN", changed, detail: result.detail };
  }
  if (result.verdict === "QUARANTINED") {
    const changed = await applyScanResult(asset.id, "QUARANTINED", result);
    return {
      id: asset.id,
      scanStatus: changed ? "QUARANTINED" : "PENDING_SCAN",
      changed,
      detail: result.signature ?? result.detail,
    };
  }

  return {
    id: asset.id,
    scanStatus: "PENDING_SCAN",
    changed: false,
    detail: result.detail,
  };
}

export async function processPendingMediaScans(limit = 10): Promise<{
  scannerAvailable: boolean;
  processed: number;
  results: Array<{ id: string; scanStatus: string; changed: boolean; detail: string }>;
}> {
  const bounded = Math.max(1, Math.min(25, Math.trunc(limit)));
  const ping = await pingMediaScanner();
  if (!ping.available) {
    return { scannerAvailable: false, processed: 0, results: [] };
  }

  const pending = await prisma.privateMediaAsset.findMany({
    where: { scanStatus: "PENDING_SCAN", deletedAt: null },
    orderBy: { createdAt: "asc" },
    take: bounded,
    select: { id: true },
  });

  const results = [];
  for (const row of pending) {
    results.push(await processPrivateMediaAssetScan(row.id));
  }
  return { scannerAvailable: true, processed: results.length, results };
}

export async function getMediaScanQueueSnapshot() {
  const [pending, clean, quarantined, blocked, oldestPending] = await Promise.all([
    prisma.privateMediaAsset.count({ where: { scanStatus: "PENDING_SCAN", deletedAt: null } }),
    prisma.privateMediaAsset.count({ where: { scanStatus: "CLEAN", deletedAt: null } }),
    prisma.privateMediaAsset.count({ where: { scanStatus: "QUARANTINED", deletedAt: null } }),
    prisma.privateMediaAsset.count({ where: { scanStatus: "BLOCKED", deletedAt: null } }),
    prisma.privateMediaAsset.findFirst({
      where: { scanStatus: "PENDING_SCAN", deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true, createdAt: true, mimeType: true, sizeBytes: true },
    }),
  ]);
  const scanner = await pingMediaScanner();
  return {
    scanner,
    counts: { pending, clean, quarantined, blocked },
    oldestPending: oldestPending
      ? {
          id: oldestPending.id,
          createdAt: oldestPending.createdAt.toISOString(),
          mimeType: oldestPending.mimeType,
          sizeBytes: oldestPending.sizeBytes,
          ageMs: Date.now() - oldestPending.createdAt.getTime(),
        }
      : null,
    failClosed: true,
    manualCleanDisabled: true,
  };
}
