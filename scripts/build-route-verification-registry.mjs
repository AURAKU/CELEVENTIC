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
    purpose: "Show one catalogue template and its live preview.",
    actual: "Floral Garden, Kente Heritage, Visa Stamp, Kente Court, and Gilded Letter returned HTTP 200. After the nested home-link fix, a reload had zero nested anchors and zero console errors.",
    browser: "partial",
    defects: "Guest journey from opening through RSVP was not completed. HTTP 200 is not acceptance.",
  },
  "handler:/api/marketplace/bookings/[id]/pay": {
    classification: "NOT_TESTED",
    purpose: "Start a provider checkout for an event-service booking deposit or balance.",
    actual: "Not invoked. initializePayment now refuses the integration database, the preview URL, and automated tests before a provider call.",
    security: "Live checkout remains available on a public production host. Local and test runs cannot open one.",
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
  routes,
};

writeFileSync("docs/route-verification-registry.json", JSON.stringify(document, null, 2));
console.log(JSON.stringify({ discovered: document.discovered, verified: document.verified, counts }));
