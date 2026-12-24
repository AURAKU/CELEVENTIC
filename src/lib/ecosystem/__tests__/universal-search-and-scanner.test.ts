import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  resolveSafeQrNavigationTarget,
  searchAuthorizedQuickActionsAndServices,
} from "@/lib/ecosystem/universal-search";

test("Phase 10.1E: Universal Search enforces RBAC and never exposes admin routes to standard users", () => {
  const organizerResults = searchAuthorizedQuickActionsAndServices("Connect", "ORGANIZER");
  assert.ok(
    !organizerResults.some((item) => item.href.startsWith("/admin")),
    "Non-admin users must never receive /admin search results"
  );

  const adminResults = searchAuthorizedQuickActionsAndServices("Connect", "SUPER_ADMIN");
  assert.ok(
    adminResults.some((item) => item.href.startsWith("/admin/celeyou/production")),
    "Super admins should be able to discover authorized Production Hub routes"
  );

  const searchApiSource = fs.readFileSync(
    path.join(process.cwd(), "src/app/api/v2/ecosystem/search/route.ts"),
    "utf8"
  );
  assert.ok(!searchApiSource.includes("email: { contains"), "Must never query email substrings");
  assert.ok(!searchApiSource.includes("phone: { contains"), "Must never query phone substrings");
});

test("Phase 10.1E: Universal Scanner routes supported Celeventic QR codes safely with explicit confirmation and gates financial/hardware codes", () => {
  // Supported profile, admission, invitation, ticket, and NFC token routes
  const profile = resolveSafeQrNavigationTarget("cele://v1/profile/kwame-mensah");
  assert.equal(profile.status, "SUPPORTED_ROUTE");
  assert.equal(profile.destinationHref, "/u/kwame-mensah");
  assert.equal(profile.autoExecuteAllowed, false);
  assert.equal(profile.requiresExplicitConfirmation, true);

  const httpsProfile = resolveSafeQrNavigationTarget("https://www.celeventic.com/card/ama-demo");
  assert.equal(httpsProfile.status, "SUPPORTED_ROUTE");
  assert.equal(httpsProfile.destinationHref, "/card/ama-demo");

  const nfcToken = resolveSafeQrNavigationTarget("https://www.celeventic.com/n/abc123token");
  assert.equal(nfcToken.status, "SUPPORTED_ROUTE");
  assert.equal(nfcToken.destinationHref, "/n/abc123token");

  const invite = resolveSafeQrNavigationTarget("https://www.celeventic.com/invite/wedding-2026");
  assert.equal(invite.status, "SUPPORTED_ROUTE");
  assert.equal(invite.destinationHref, "/invite/wedding-2026");

  const ticket = resolveSafeQrNavigationTarget("https://www.celeventic.com/tickets/pass-998");
  assert.equal(ticket.status, "SUPPORTED_ROUTE");
  assert.equal(ticket.destinationHref, "/tickets/pass-998");

  const admit = resolveSafeQrNavigationTarget("cele://v1/ticket/check-in-42");
  assert.equal(admit.status, "SUPPORTED_ROUTE");
  assert.equal(admit.destinationHref, "/dashboard/qr-admission?token=check-in-42");

  // Receive codes open a confirmation page. Scanning never takes money.
  const payReceive = resolveSafeQrNavigationTarget("cele://v1/pay-receive/u-1234");
  assert.equal(payReceive.status, "SUPPORTED_ROUTE");
  assert.equal(payReceive.destinationHref, "/pay/r/u-1234");
  assert.equal(payReceive.autoExecuteAllowed, false);
  assert.equal(payReceive.requiresExplicitConfirmation, true);

  const httpsReceive = resolveSafeQrNavigationTarget("https://www.celeventic.com/pay/r/u-1234");
  assert.equal(httpsReceive.status, "SUPPORTED_ROUTE");
  assert.equal(httpsReceive.destinationHref, "/pay/r/u-1234");
  assert.equal(httpsReceive.autoExecuteAllowed, false);

  const dynamicPay = resolveSafeQrNavigationTarget("cele://v1/pay-vendor/dyn-9999");
  assert.equal(dynamicPay.status, "GATED_FEATURE");
  assert.equal(dynamicPay.destinationHref, null);

  const recovery = resolveSafeQrNavigationTarget("cele://v1/recovery/dev-1234");
  assert.equal(recovery.status, "GATED_FEATURE");
  assert.equal(recovery.destinationHref, null);

  // Untrusted external links and XSS protocols are strictly blocked
  const phish = resolveSafeQrNavigationTarget("https://evil.example/u/kwame");
  assert.equal(phish.status, "UNTRUSTED_OR_UNKNOWN");
  assert.equal(phish.destinationHref, null);

  const xss = resolveSafeQrNavigationTarget("javascript:alert(1)");
  assert.equal(xss.status, "UNTRUSTED_OR_UNKNOWN");
  assert.equal(xss.destinationHref, null);

  const customerCopy = [profile, payReceive, dynamicPay, recovery, phish, xss]
    .flatMap((item) => [item.label, item.summary, item.safetyNote])
    .join("\n");
  assert.doesNotMatch(customerCopy, /payload|namespace|Phase \d|Gated|PostgreSQL|sandbox/i);
  assert.match(payReceive.summary, /will not take money/);
  assert.equal(payReceive.autoExecuteAllowed, false);

  const scannerSource = fs.readFileSync(
    path.join(process.cwd(), "src/components/ecosystem/universal-scanner-client.tsx"),
    "utf8"
  );
  assert.match(scannerSource, /\/api\/scan\/resolve/);
  assert.match(scannerSource, /QrCameraScanner/);
  assert.match(scannerSource, />\s*Scan\s*<\/h1>/);
  assert.doesNotMatch(
    scannerSource,
    /Safe Classification Mode|Classify Safely|QR Payload|payload namespace/i
  );

  const hubSource = fs.readFileSync(
    path.join(process.cwd(), "src/app/dashboard/ecosystem/ecosystem-hub-client.tsx"),
    "utf8"
  );
  assert.doesNotMatch(hubSource, /Realtime SSE|Outbox Replay|QR Namespace|Phase 1 Security|NTAG213/);
});
