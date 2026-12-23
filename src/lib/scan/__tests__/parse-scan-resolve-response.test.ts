import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseScanResolveResponse,
  safeAppHref,
} from "@/lib/scan/parse-scan-resolve-response";

describe("parseScanResolveResponse", () => {
  it("ignores api and other unknown fields while keeping the open path", () => {
    const result = parseScanResolveResponse({
      api: 1,
      outcome: "open",
      kind: "invitation",
      label: "Invitation",
      message: "Recognized as Invitation.",
      href: "/invite/wedding-2026",
      debugSecret: "must-not-surface",
      nested: { evil: true },
    });

    assert.deepEqual(result, {
      outcome: "open",
      kind: "invitation",
      label: "Invitation",
      message: "Recognized as Invitation.",
      href: "/invite/wedding-2026",
    });
    assert.equal(JSON.stringify(result).includes("api"), false);
    assert.equal(JSON.stringify(result).includes("debugSecret"), false);
    assert.equal(JSON.stringify(result).includes("evil"), false);
  });

  it("keeps denied and refused copy without trusting href from the body", () => {
    const denied = parseScanResolveResponse({
      api: 99,
      outcome: "denied",
      message: "Sign in to scan.",
      href: "/admin/anything",
    });
    assert.equal(denied.outcome, "denied");
    assert.equal(denied.message, "Sign in to scan.");
    assert.equal(denied.href, null);

    const refused = parseScanResolveResponse({
      outcome: "refused",
      label: "Unknown code",
      message: "Too many scans. Wait a moment and try again.",
      href: "//evil.example",
    });
    assert.equal(refused.outcome, "refused");
    assert.equal(refused.href, null);
  });

  it("refuses an open body when the href is not a safe app path", () => {
    assert.equal(safeAppHref("//evil.example/path"), null);
    assert.equal(safeAppHref("https://evil.example/path"), null);
    assert.equal(safeAppHref("/invite/ok"), "/invite/ok");

    const result = parseScanResolveResponse({
      api: 1,
      outcome: "open",
      message: "Should not navigate",
      href: "https://evil.example/invite",
    });
    assert.equal(result.outcome, "refused");
    assert.equal(result.href, null);
    assert.equal(result.message, "This code could not be checked. Nothing was opened.");
  });

  it("falls back when the body is missing or malformed", () => {
    const empty = parseScanResolveResponse(null);
    assert.equal(empty.outcome, "refused");
    assert.equal(empty.href, null);
    assert.equal(empty.message, "This code could not be checked. Nothing was opened.");

    const weird = parseScanResolveResponse({ outcome: "launch", message: "  " });
    assert.equal(weird.outcome, "refused");
    assert.equal(weird.message, "This code could not be checked. Nothing was opened.");
  });
});
