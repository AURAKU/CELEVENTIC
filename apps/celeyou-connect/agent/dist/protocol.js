"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.APPROVED_NFC_HOSTS = void 0;
exports.assertApprovedCommandNfcDestination = assertApprovedCommandNfcDestination;
exports.verifySignedCommand = verifySignedCommand;
exports.redactAgentDiagnosticPayload = redactAgentDiagnosticPayload;
const node_crypto_1 = require("node:crypto");
exports.APPROVED_NFC_HOSTS = new Set([
    "celeventic.com",
    "www.celeventic.com",
    "celeventic.org",
    "www.celeventic.org",
    "celeventic.online",
    "www.celeventic.online",
]);
function assertApprovedCommandNfcDestination(url) {
    let parsed;
    try {
        parsed = new URL(url.trim());
    }
    catch {
        throw new Error("DESTINATION_INVALID: Malformed NFC destination URL.");
    }
    if (parsed.protocol !== "https:" || !exports.APPROVED_NFC_HOSTS.has(parsed.hostname.toLowerCase())) {
        throw new Error("DESTINATION_INVALID: Untrusted host or non-HTTPS scheme.");
    }
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parsed.search || parsed.hash || parts[0] !== "n" || parts.length !== 2) {
        throw new Error("DESTINATION_INVALID: Physical cards require clean /n/{token} path.");
    }
    return parsed.toString();
}
function verifySignedCommand(envelope, commandSigningKey, seenNonces, now = new Date()) {
    if (seenNonces.has(envelope.nonce)) {
        return { ok: false, reason: "REPLAYED" };
    }
    const expiresMs = Date.parse(envelope.expiresAtIso);
    if (!Number.isFinite(expiresMs) || expiresMs <= now.getTime()) {
        return { ok: false, reason: "EXPIRED" };
    }
    const canonical = JSON.stringify([
        envelope.commandId,
        envelope.workstationId,
        envelope.jobId ?? "",
        envelope.physicalCardId ?? "",
        envelope.operation,
        envelope.expectedUrl ?? "",
        envelope.nonce,
        envelope.expiresAtIso,
    ]);
    const expectedHex = (0, node_crypto_1.createHmac)("sha256", commandSigningKey).update(canonical).digest("hex");
    const expectedBuf = Buffer.from(expectedHex, "hex");
    const actualBuf = Buffer.from(envelope.signature, "hex");
    if (expectedBuf.length !== actualBuf.length || !(0, node_crypto_1.timingSafeEqual)(expectedBuf, actualBuf)) {
        return { ok: false, reason: "INVALID_SIGNATURE" };
    }
    seenNonces.add(envelope.nonce);
    if (seenNonces.size > 2000) {
        const first = seenNonces.values().next().value;
        if (first)
            seenNonces.delete(first);
    }
    return { ok: true };
}
function redactAgentDiagnosticPayload(value) {
    const SECRET_KEYS = /secret|token|password|authorization|credential|cookie|apikey|api_key|signingkey/i;
    if (value === null || value === undefined)
        return value;
    if (typeof value === "string") {
        return value
            .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
            .replace(/cyws_[A-Za-z0-9_-]+/g, "cyws_[REDACTED]")
            .replace(/cyss_[A-Za-z0-9_-]+/g, "cyss_[REDACTED]");
    }
    if (Array.isArray(value)) {
        return value.map((item) => redactAgentDiagnosticPayload(item));
    }
    if (typeof value === "object") {
        const out = {};
        for (const [k, v] of Object.entries(value)) {
            out[k] = SECRET_KEYS.test(k) ? "[REDACTED]" : redactAgentDiagnosticPayload(v);
        }
        return out;
    }
    return value;
}
