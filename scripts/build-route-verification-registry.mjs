import { readFileSync, writeFileSync } from "node:fs";

const inventory = JSON.parse(readFileSync("src/quality/route-inventory.json", "utf8"));

function product(path) {
  if (path.includes("celepalm") || path.includes("/scan/palm")) return "CelePalm";
  if (path.includes("message") || path.includes("celeme")) return "CeleMe";
  if (path.includes("celepay") || path.includes("celewallet") || path.includes("/payments") || path.includes("/wallet")) return "CelePay";
  if (path.includes("business-card") || path.startsWith("/u/") || path.includes("celeyou") || path.includes("celeid")) return "CeleYou";
  if (path.includes("celepocket") || path.includes("celeai")) return "CelePocket";
  if (path.includes("invitation")) return "Invitations";
  if (path.includes("ticket") || path.includes("celepass")) return "Ticketing";
  if (path.includes("commerce") || path.includes("marketplace") || path.includes("vendor")) return "Marketplace";
  if (path.includes("reward")) return "CeleRewards";
  if (path.includes("celefind")) return "CeleFind";
  if (path.startsWith("/admin") || path.startsWith("/api/admin")) return "Admin";
  return "Platform";
}

const notes = {
  "page:/invitations/templates/[slug]": {
    classification: "PARTIALLY_VERIFIED",
    purpose: "Show one catalogue template and let the preview play that template's opening.",
    actual: "Playwright on 127.0.0.1:3025 tapped the catalogue poster and skipped the 12.5s film. After 5071d96d the paint log shows the sample names inside the gilded, emerald, and kente frames. No RSVP was submitted on this catalogue page.",
    browser: "partial",
    defects: "Catalogue RSVP, seating, guest upload, and thank-you were not submitted in the browser. Motion previews stay unpublished. The published guest path is a different route.",
  },
  "handler:/api/rsvp": {
    classification: "VERIFIED",
    purpose: "Record a guest RSVP only when the caller proves they have that invitation.",
    expected: "A wrong uniqueLink returns 403. The matching link stores ACCEPTED and does not invent an email.",
    actual: "POST on file:/tmp/invite-journey.db returned 403 RSVP_PROOF_MISMATCH for a foreign link, then 200 with response ACCEPTED. The guest row status was ACCEPTED and email stayed empty. Resend was disabled, so no email was sent. The forged host was not copied into the response.",
    api: "passed",
    browser: "not_run",
    security: "Invitation proof is required. A forged Host header is ignored because this handler does not build a customer URL from it.",
    defects: null,
  },
  "page:/invite/[link]": {
    classification: "PARTIALLY_VERIFIED",
    purpose: "Published guest invitation: opening design, RSVP, seat, QR admission, upload, and thank-you.",
    expected: "Each of the eight templates keeps its hero, theme, and opening. Links use https://www.celeventic.com.",
    actual: "Service journey on file:/tmp/invite-journey.db passed for arch-green, floral-garden, glass-acrylic, kente-heritage-union, passport-luxe, gilded-vows, emerald-promise, and kente-court. RSVP, Table 4 seat 2, admission, hero upload, and thank-you publish all completed. The page component was not rendered in a browser.",
    api: "not_run",
    browser: "not_run",
    defects: "Opening film and page layout were not viewed in a browser for these published rows.",
  },
  "handler:/api/tickets": {
    classification: "VERIFIED",
    purpose: "Buy a ticket, or let the event organizer read the ticket list.",
    expected: "A priced purchase stays pending and unpaid. A free purchase is paid without a provider. The organizer can read the event. A stranger cannot.",
    actual: "On the built app at 127.0.0.1:3099, a priced purchase returned 201 PENDING with soldCount 0. A complimentary purchase returned 201 PAID and requiresPayment false. The organizer session, created by the credentials login, got 200. The stranger session got 403. No payment row was added. The forged host was not copied into the response.",
    api: "passed",
    browser: "not_run",
    security: "Sessions came from the credentials route for two synthetic users on the isolated database. No provider checkout URL was returned.",
    defects: "The browser was not used. A non-zero price was not confirmed through a signed webhook.",
  },
  "handler:/api/tickets/orders/[orderId]": {
    classification: "VERIFIED",
    purpose: "Let the event organizer refund a paid unused ticket.",
    expected: "The organizer refunds one paid order and inventory returns. Another organizer is refused. No provider refund is sent.",
    actual: "On the built app, the stranger's refund was refused with 400 and the order stayed paid. The organizer's refund returned 200 REFUNDED with providerRefundPending true. soldCount returned to 0. Payments stayed at 29.",
    api: "passed",
    browser: "not_run",
    security: "The refund handler does not call Paystack or Hubtel. The refusal is a 400, not a 403.",
    defects: "The browser was not used. The stranger receives 400 rather than 403.",
  },
  "page:/qr/[token]": {
    classification: "VERIFIED",
    purpose: "Resolve a ticket QR to the public admission URL.",
    expected: "A ticket token redirects to https://www.celeventic.com and ignores a forged host.",
    actual: "On the built app, the complimentary ticket QR returned 307 to https://www.celeventic.com/admission/…. The location did not contain localhost, 127.0.0.1, or the forged host.",
    api: "passed",
    browser: "not_run",
    security: "Host and X-Forwarded-Host were set to evil.example. The redirect stayed on the canonical origin.",
    defects: "The browser was not used. This check covered one ticket token, not every QR type.",
  },
  "handler:/api/payments/webhook": {
    classification: "PARTIALLY_VERIFIED",
    purpose: "Accept a provider payment callback only when the signature is valid.",
    expected: "A Paystack body with a fake signature is rejected and does not change a payment.",
    actual: "POST on the built app returned 401 Invalid signature. The isolated database still had 29 payments and no paid ticket order.",
    api: "passed",
    browser: "not_run",
    security: "The mock payload used a fake reference and a fake x-paystack-signature. No provider was called.",
    defects: "A valid signature and a successful charge were not replayed.",
  },
  "handler:/api/messages": {
    classification: "PARTIALLY_VERIFIED",
    purpose: "Read one CeleMe thread for a participant.",
    actual: "messageService.getThread on file:/tmp/sprint02-accept.db rejects a stranger with 'You cannot open this conversation.' The HTTP handler was not called.",
    browser: "not_run",
    defects: "No browser sign-in. The preview database is the shared integration file, so this sprint did not register through 3025.",
  },
  "handler:/api/messages/block": {
    classification: "PARTIALLY_VERIFIED",
    purpose: "Block another CeleMe account.",
    actual: "The isolated service test blocked, rejected a send, then unblockUser allowed a later send. POST /api/messages/block was not called.",
    browser: "not_run",
    security: "unblockUser exists on the service only. This route's POST blocks and does not unblock.",
    defects: "No guest-facing unblock control was exercised.",
  },
  "handler:/api/marketplace/bookings/[id]/pay": {
    classification: "NOT_TESTED",
    purpose: "Start a provider checkout for an event-service booking deposit or balance.",
    actual: "Not invoked. initializePayment refuses the test runner, sandbox and integration classes, file databases, and local URLs even if CELEVENTIC_ALLOW_LIVE_PAYMENTS=1.",
    security: "A public Postgres host on celeventic.com can still initialize a provider. An explicit CELEVENTIC_PAYMENT_ENV=production is the forward setting. The allow flag alone does not open a charge.",
    defects: "Webhook, idempotency, and refund behavior for this route were not executed.",
  },
  "handler:/api/messages/calls": {
    classification: "FEATURE_DISABLED",
    purpose: "Start a CeleMe voice or video call.",
    actual: "Authenticated POST returns 501 with CM4_INFRASTRUCTURE_REQUIRED. The message screen shows a disabled Calls unavailable control.",
    defects: "No signaling, TURN, or media server.",
  },
};

const routes = inventory.routes.map((route) => {
  const extra = notes[route.id] ?? {};
  return {
    id: route.id,
    path: route.path,
    product: product(route.path),
    purpose: extra.purpose ?? null,
    kind: route.kind,
    public: route.authExpectation === "public",
    authentication: route.authExpectation,
    permissions: null,
    featureFlags: [],
    integrations: [],
    database: null,
    expected: extra.expected ?? extra.purpose ?? null,
    actual: extra.actual ?? null,
    browser: extra.browser ?? "not_run",
    api: extra.api ?? "not_run",
    mobile: "not_run",
    security: extra.security ?? "not_reviewed",
    production: "not_assessed",
    classification: extra.classification ?? "NOT_TESTED",
    defects: extra.defects ?? null,
    source: route.source,
    methods: route.methods,
  };
});

const counts = {};
for (const route of routes) counts[route.classification] = (counts[route.classification] ?? 0) + 1;

const document = {
  generatedFrom: "src/quality/route-inventory.json",
  discovered: inventory.summary.total,
  verified: counts.VERIFIED ?? 0,
  counts,
  rule: "HTTP 200 is not functional verification. Destructive and financial routes are not called by this generator.",
  publicOriginNote:
    "Public-origin pinning is tested at src/lib/app-url.ts. This file does not mean all discovered routes were browser-verified, and HTTP 200 is not VERIFIED.",
  routes,
};

writeFileSync("docs/route-verification-registry.json", JSON.stringify(document, null, 2));
console.log(JSON.stringify({ discovered: document.discovered, verified: document.verified, counts }));
