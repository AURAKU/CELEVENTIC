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
    actual: "Playwright on 127.0.0.1:3025 tapped the catalogue poster, saw Skip intro while the 12.5s film was playing muted, and skipped it. Arch, floral, glass, kente heritage, and passport then showed their sample names inside the phone. Gilded vows showed the letter, then a blank frame. Emerald's armed seal did not reveal Maya and Gabriel. Kente court text was in the page and the phone frame was blank. Reduced motion replaced the gilded letter with Open invitation. Shots are in artifacts/creative-review/guest-journeys-20261211T0339Z. No RSVP was submitted.",
    browser: "partial",
    defects: "RSVP, QR, seating, guest photo upload, and thank-you were not completed. The sales checklist is not a guest RSVP. Emerald seal and the gilded and kente-court frames did not show the opened invitation. Motion previews stay unpublished.",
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
    expected: extra.purpose ?? null,
    actual: extra.actual ?? null,
    browser: extra.browser ?? "not_run",
    api: "not_run",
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
