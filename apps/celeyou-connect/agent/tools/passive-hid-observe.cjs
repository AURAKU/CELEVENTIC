#!/usr/bin/env node
/**
 * CeleYou Connect — PASSIVE HID observer (diagnostic tool, read-only).
 *
 * Purpose: record what an undocumented/proprietary USB HID reader volunteers on its
 * Interrupt-IN endpoint while idle and while a card is presented/removed.
 *
 * HARD SAFETY RULES (enforced by construction — this file never calls these APIs):
 *   - NO device.write()               (no output reports)
 *   - NO device.sendFeatureReport()   (no feature reports)
 *   - NO device.getFeatureReport()    (no control-transfer requests)
 *   - NO vendor commands, NO guessed opcodes, NO blind protocol probing.
 *
 * It only opens the HID interface and listens for unsolicited input reports.
 *
 * Interpretation policy: bytes observed here are UNKNOWN. They are NOT card UIDs and NOT
 * NDEF records. The summary therefore reports only structure (count, length, timing,
 * repeatability via a truncated hash). Raw bytes go to a local file you control and must
 * NEVER be committed (they may contain card identifiers).
 *
 * Usage:
 *   node tools/passive-hid-observe.cjs --vid 0416 --pid 8020 --seconds 30 --label baseline --out /tmp/obs-baseline.jsonl
 */
const crypto = require("node:crypto");
const fs = require("node:fs");

function arg(name, def) {
  const i = process.argv.indexOf("--" + name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : def;
}

const vid = parseInt(arg("vid", "0416"), 16);
const pid = parseInt(arg("pid", "8020"), 16);
const seconds = Number(arg("seconds", "30"));
const label = arg("label", "observation");
const out = arg("out", `/tmp/celeyou-passive-${label}-${Date.now()}.jsonl`);

let HID;
try {
  HID = require("node-hid");
} catch (e) {
  console.error("node-hid is not available:", e.message);
  process.exit(2);
}

const matches = HID.devices().filter((d) => d.vendorId === vid && d.productId === pid);
if (matches.length === 0) {
  console.log(JSON.stringify({ label, ok: false, reason: "device-not-enumerated", vid, pid }));
  process.exit(3);
}

const info = matches[0];
let dev;
try {
  dev = new HID.HID(info.path);
} catch (e) {
  console.log(JSON.stringify({ label, ok: false, reason: "open-failed", message: String(e.message || e) }));
  process.exit(4);
}

const t0 = Date.now();
const reports = [];
const fd = fs.openSync(out, "w");

dev.on("data", (buf) => {
  const at = Date.now() - t0;
  const hash = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 8);
  reports.push({ at, len: buf.length, hash });
  fs.writeSync(fd, JSON.stringify({ at, len: buf.length, hash, hex: buf.toString("hex") }) + "\n");
});
dev.on("error", (err) => {
  fs.writeSync(fd, JSON.stringify({ at: Date.now() - t0, error: String(err && err.message ? err.message : err) }) + "\n");
});

setTimeout(() => {
  try {
    dev.close();
  } catch {
    /* ignore */
  }
  fs.closeSync(fd);
  const intervals = reports.slice(1).map((r, i) => r.at - reports[i].at);
  const lens = [...new Set(reports.map((r) => r.len))];
  const hashes = new Map();
  for (const r of reports) hashes.set(r.hash, (hashes.get(r.hash) || 0) + 1);
  console.log(
    JSON.stringify(
      {
        label,
        ok: true,
        device: { vendorId: info.vendorId, productId: info.productId, product: info.product, interface: info.interface, usagePage: info.usagePage, usage: info.usage },
        windowSeconds: seconds,
        inputReportsReceived: reports.length,
        distinctReportLengths: lens,
        distinctPayloads: hashes.size,
        payloadRepeatability: [...hashes.entries()].map(([h, n]) => ({ hash: h, count: n })).slice(0, 8),
        firstReportAtMs: reports[0] ? reports[0].at : null,
        lastReportAtMs: reports.length ? reports[reports.length - 1].at : null,
        minIntervalMs: intervals.length ? Math.min(...intervals) : null,
        maxIntervalMs: intervals.length ? Math.max(...intervals) : null,
        rawFile: out,
        interpretation: "UNKNOWN — bytes are not treated as card UIDs or NDEF",
        outputReportsSent: 0,
        featureReportsSent: 0,
      },
      null,
      2
    )
  );
  process.exit(0);
}, seconds * 1000);
