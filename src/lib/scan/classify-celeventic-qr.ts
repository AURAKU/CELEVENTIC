/**
 * Classify a scanned Celeventic QR without looking up private records.
 *
 * The result is a candidate only. `applyScanAccess` decides whether a href
 * may be returned. Payment codes never carry a wallet path. Organizer, admin,
 * and door-scanner paths stay empty until a grant from the existing access
 * checks is supplied.
 */

import { isCeleventicDomain } from "@/lib/app-url";
import { extractPassToken } from "@/lib/admission/pass-token-format";
import { isAdmissionCode } from "@/lib/admission/pass-code";
import { extractVendorTeamToken } from "@/lib/vendor-pass/token-format";
import { parseEcosystemQrPayload } from "@/lib/ecosystem/qr-namespaces";
import { isTicketDesignPreviewPayload } from "@/lib/ticketing-studio/model";

const VENDOR_ACCESS_TOKEN = /^cvs1\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/;

export const CELEPAY_SCAN_HREF = "/dashboard/celepay";

export type ScanKind =
  | "celeyou_profile"
  | "celeyou_card"
  | "celeyou_nfc"
  | "invitation"
  | "guest_pass"
  | "ticket"
  | "admission"
  | "event"
  | "memorial"
  | "memory"
  | "memorybook"
  | "gift"
  | "vendor_pass"
  | "payment"
  | "guide"
  | "organizer"
  | "admin"
  | "wallet"
  | "unknown";

export type ScanGrantRequirement =
  | "none"
  | "admin"
  | "event"
  | "gate_only"
  | "event_visibility"
  | "payment_safe"
  | "wallet_blocked"
  | "unknown";

export interface ClassifiedQr {
  kind: ScanKind;
  label: string;
  /** Public or possession path. Null when nothing may be opened yet. */
  href: string | null;
  eventId: string | null;
  eventSlug: string | null;
  eventSurface: "sales" | "site" | null;
  /** Admission credential that staff may take to the existing door scanner. */
  gateToken: string | null;
  requiresGrant: ScanGrantRequirement;
  /** Fixed refusal copy. Never includes the scanned secret. */
  note: string | null;
}

export type ScanOutcome = "open" | "denied" | "refused";

export interface ScanResolution {
  outcome: ScanOutcome;
  kind: ScanKind;
  label: string;
  message: string;
  href: string | null;
}

export interface ScanGrants {
  allowAdmin: boolean;
  allowEvent: boolean;
  allowGate: boolean;
  /** True only when the public event page would already show this event. */
  eventIsPublic: boolean | null;
  organizerHref: string | null;
  gateHref: string | null;
}

const PAYMENT_NAMESPACES = new Set([
  "personal_receive",
  "merchant_receive",
  "dynamic_pay",
  "fixed_request",
  "invoice",
  "group_contribution",
  "refund_ref",
]);

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
const OWN_DASHBOARD = new Set([
  "/dashboard/celepay",
  "/dashboard/wallet",
  "/dashboard/celewallet",
  "/dashboard/business-card",
  "/dashboard/invitations",
  "/dashboard/tickets",
  "/dashboard/memory",
  "/dashboard/messages",
  "/dashboard/vendors",
  "/dashboard/venues",
  "/dashboard/events/create",
]);

const LABELS: Record<ScanKind, string> = {
  celeyou_profile: "CeleYou",
  celeyou_card: "CeleYou card",
  celeyou_nfc: "CeleYou card",
  invitation: "Invitation",
  guest_pass: "Guest pass",
  ticket: "Ticket",
  admission: "Admission",
  event: "Event",
  memorial: "Memorial",
  memory: "Memory",
  memorybook: "Memory book",
  gift: "Gift",
  vendor_pass: "Vendor pass",
  payment: "CelePay",
  guide: "Guide",
  organizer: "Event",
  admin: "Admin",
  wallet: "Wallet",
  unknown: "Unknown code",
};

function emptyGrants(): ScanGrants {
  return {
    allowAdmin: false,
    allowEvent: false,
    allowGate: false,
    eventIsPublic: null,
    organizerHref: null,
    gateHref: null,
  };
}

function classified(
  kind: ScanKind,
  href: string | null,
  requiresGrant: ScanGrantRequirement,
  extra?: Partial<Pick<ClassifiedQr, "eventId" | "eventSlug" | "eventSurface" | "gateToken">>
): ClassifiedQr {
  return {
    kind,
    label: LABELS[kind],
    href,
    eventId: extra?.eventId ?? null,
    eventSlug: extra?.eventSlug ?? null,
    eventSurface: extra?.eventSurface ?? null,
    gateToken: extra?.gateToken ?? null,
    requiresGrant,
    note: null,
  };
}

function refused(kind: ScanKind, message: string): ScanResolution {
  return { outcome: kind === "unknown" ? "refused" : "denied", kind, label: LABELS[kind], message, href: null };
}

function opened(kind: ScanKind, href: string, message: string): ScanResolution {
  return { outcome: "open", kind, label: LABELS[kind], message, href };
}

export function segmentOk(value: string): string | null {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }
  if (!decoded || decoded.length > 160) return null;
  if (decoded.includes("/") || decoded.includes("\\") || decoded.includes("..") || decoded.includes("%")) {
    return null;
  }
  if (!/^[A-Za-z0-9._~-]+$/.test(decoded)) return null;
  return decoded;
}

function enc(value: string): string {
  return encodeURIComponent(value);
}

function safeHash(hash: string): string {
  if (!hash || hash === "#") return "";
  return /^#[A-Za-z0-9_-]{1,80}$/.test(hash) ? hash : "";
}

function allowedQuery(params: URLSearchParams, key: string): string {
  const value = params.get(key);
  if (!value || params.getAll(key).length !== 1) return "";
  const clean = segmentOk(value);
  return clean ? `${key}=${enc(clean)}` : "";
}

function withQuery(path: string, query: string, hash: string): string {
  return `${path}${query ? `?${query}` : ""}${safeHash(hash)}`;
}

function isPrivilegedPath(href: string): boolean {
  const path = href.split(/[?#]/, 1)[0] ?? href;
  if (path === "/dashboard/events/create") return false;
  return (
    path.startsWith("/admin") ||
    path.startsWith("/dashboard/events/") ||
    path.startsWith("/dashboard/qr-admission") ||
    path.startsWith("/api")
  );
}

function isWalletPath(href: string): boolean {
  const path = href.split(/[?#]/, 1)[0] ?? href;
  if (path === "/dashboard/wallet" || path === "/dashboard/celewallet" || path === "/dashboard/celepay") {
    return false;
  }
  return /\/wallet\/?$/.test(path);
}

/** Staff door link. Event id only. The admission secret is not copied into the URL. */
export function safeGateHref(href: string | null): string | null {
  if (!href || !href.startsWith("/dashboard/qr-admission?")) return null;
  let url: URL;
  try {
    url = new URL(href, "https://www.celeventic.com");
  } catch {
    return null;
  }
  if (url.pathname !== "/dashboard/qr-admission") return null;
  const eventId = url.searchParams.get("eventId");
  if (!eventId || !segmentOk(eventId)) return null;
  if ([...url.searchParams.keys()].some((key) => key !== "eventId")) return null;
  return `/dashboard/qr-admission?eventId=${enc(eventId)}`;
}

export function safeOrganizerHref(href: string | null): string | null {
  if (!href || !href.startsWith("/dashboard/events/")) return null;
  let url: URL;
  try {
    url = new URL(href, "https://www.celeventic.com");
  } catch {
    return null;
  }
  if (url.search || url.hash) return null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length < 3 || parts[0] !== "dashboard" || parts[1] !== "events") return null;
  if (parts[2] === "create") return null;
  if (!parts.every((part) => segmentOk(part))) return null;
  return `/${parts.map(enc).join("/")}`;
}

function hostAllowed(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (LOCAL_HOSTS.has(host)) return true;
  return isCeleventicDomain(host);
}

function rejectEarly(raw: string): ClassifiedQr | null {
  if (!raw || raw.length > 2048) {
    return classified("unknown", null, "unknown");
  }
  const lower = raw.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("file:") ||
    lower.startsWith("blob:") ||
    lower.startsWith("//")
  ) {
    return classified("unknown", null, "unknown");
  }
  if (isTicketDesignPreviewPayload(raw)) {
    const preview = classified("unknown", null, "unknown");
    preview.note = "This is a ticket design preview, not a live pass. Nothing was opened.";
    return preview;
  }
  if (isAdmissionCode(raw)) {
    const code = classified("admission", null, "gate_only");
    code.note = "This short code only works at the event gate for staff the organizer authorized.";
    return code;
  }
  return null;
}

function fromCeleUri(raw: string): ClassifiedQr | null {
  if (!raw.toLowerCase().startsWith("cele:")) return null;
  const parsed = parseEcosystemQrPayload(raw);
  if (!parsed.valid) return classified("unknown", null, "unknown");
  const token = segmentOk(parsed.token);
  if (!token) return classified("unknown", null, "unknown");

  if (PAYMENT_NAMESPACES.has(parsed.namespace)) {
    return classified("payment", null, "payment_safe");
  }
  if (parsed.namespace === "event_contribution") {
    return classified("gift", `/gift/${enc(token)}`, "none");
  }
  if (parsed.namespace === "celeyou_profile") {
    return classified("celeyou_profile", `/u/${enc(token)}`, "none");
  }
  if (parsed.namespace === "event_admission") {
    return classified("admission", `/qr/${enc(token)}`, "none", { gateToken: token });
  }
  if (parsed.namespace === "device_recovery") {
    return classified("celeyou_nfc", `/n/${enc(token)}`, "none");
  }
  return classified("unknown", null, "unknown");
}

function classifyParts(parts: string[], params: URLSearchParams, hash: string): ClassifiedQr {
  const [a, b, c, d] = parts;
  if (!a || parts.length > 6 || parts.some((part) => !segmentOk(part))) {
    return classified("unknown", null, "unknown");
  }

  if (a === "u" && parts.length === 2 && b) {
    return classified("celeyou_profile", `/u/${enc(b)}`, "none");
  }
  if (a === "c" && parts.length === 2 && b) {
    return classified("celeyou_card", `/c/${enc(b)}`, "none");
  }
  if (a === "n" && parts.length === 2 && b) {
    return classified("celeyou_nfc", `/n/${enc(b)}`, "none");
  }
  if (a === "card" && b && parts.length === 2) {
    return classified("celeyou_card", `/card/${enc(b)}`, "none");
  }
  if (a === "card" && b && c === "present" && parts.length === 3) {
    return classified("celeyou_card", `/card/${enc(b)}/present`, "none");
  }
  if (a === "card" && b && c === "wallet") {
    return classified("wallet", null, "wallet_blocked");
  }
  if ((a === "u" || a === "card") && parts.includes("wallet")) {
    return classified("wallet", null, "wallet_blocked");
  }

  if (a === "invite" && b && (parts.length === 2 || (parts.length === 3 && c === "event-day"))) {
    const path = parts.length === 3 ? `/invite/${enc(b)}/event-day` : `/invite/${enc(b)}`;
    return classified("invitation", withQuery(path, allowedQuery(params, "guest"), hash), "none");
  }

  if (a === "admission" && b && parts.length === 2) {
    return classified("guest_pass", `/admission/${enc(b)}`, "none", { gateToken: b });
  }
  if ((a === "verify" || a === "qr") && b && parts.length === 2) {
    const kind = a === "verify" ? "ticket" : "admission";
    return classified(kind, `/${a}/${enc(b)}`, "none", { gateToken: b });
  }

  if (a === "events" && b && parts.length === 2) {
    return classified("event", `/events/${enc(b)}`, "event_visibility", { eventSlug: b, eventSurface: "sales" });
  }
  if (a === "events" && b && c && parts.length === 3 && (c === "memories" || c === "thank-you")) {
    return classified("event", `/events/${enc(b)}/${c}`, "event_visibility", { eventSlug: b, eventSurface: "sales" });
  }
  if (a === "e" && b && parts.length === 2) {
    return classified("event", `/e/${enc(b)}`, "event_visibility", { eventSlug: b, eventSurface: "site" });
  }

  if (a === "memorial" && b && parts.length === 2) {
    return classified("memorial", withQuery(`/memorial/${enc(b)}`, "", hash), "none");
  }
  if (a === "memory-upload" && b && parts.length === 2) {
    return classified("memory", `/memory-upload/${enc(b)}`, "none");
  }
  if (a === "memorybook" && b && parts.length === 2) {
    return classified("memorybook", `/memorybook/${enc(b)}`, "none");
  }
  if (a === "memory" && b === "live" && c && parts.length === 3) {
    return classified("memory", withQuery(`/memory/live/${enc(c)}`, "", hash), "none");
  }
  if (a === "memory" && b && parts.length === 2) {
    return classified("memory", withQuery(`/memory/${enc(b)}`, "", hash), "none");
  }

  if (a === "gift" && b === "receipt" && c && parts.length === 3) {
    return classified("gift", `/gift/receipt/${enc(c)}`, "none");
  }
  if (a === "gift" && b && c === "status" && d && parts.length === 4) {
    return classified("gift", `/gift/${enc(b)}/status/${enc(d)}`, "none");
  }
  if (a === "gift" && b && parts.length === 2) {
    return classified("gift", withQuery(`/gift/${enc(b)}`, allowedQuery(params, "g"), hash), "none");
  }

  if (a === "vendor-pass" && b && parts.length === 2) {
    return classified("vendor_pass", `/vendor-pass/${enc(b)}`, "none");
  }
  if (a === "vendor-access" && b && parts.length === 2) {
    return classified("vendor_pass", `/vendor-access/${enc(b)}`, "none");
  }

  if (a === "guide" && parts.length === 1) return classified("guide", "/guide", "none");
  if (a === "guide" && b && parts.length === 2) return classified("guide", `/guide/${enc(b)}`, "none");

  if (a === "tickets" && b === "my" && parts.length === 2) return classified("ticket", "/tickets/my", "none");
  if (a === "tickets" && b === "guest" && parts.length === 2) return classified("ticket", "/tickets/guest", "none");
  if (a === "tickets" && b === "orders" && c && parts.length === 3) {
    return classified("ticket", `/tickets/orders/${enc(c)}`, "none");
  }
  if (a === "tickets" && b === "checkout" && c && parts.length === 3) {
    return classified("ticket", `/tickets/checkout/${enc(c)}`, "none");
  }
  if ((a === "tickets" || a === "ticket") && b && parts.length === 2) {
    return classified("ticket", `/verify/${enc(b)}`, "none", { gateToken: b });
  }

  if (a === "pay" && b && ["r", "m", "v", "f", "i"].includes(b)) {
    return classified("payment", null, "payment_safe");
  }

  if (a === "admin") {
    const path = `/${parts.map(enc).join("/")}`;
    return classified("admin", path, "admin");
  }

  if (a === "dashboard" && b === "qr-admission") {
    const eventId = segmentOk(params.get("eventId") ?? "");
    return classified("admission", null, "gate_only", { eventId });
  }
  if (a === "dashboard" && b === "events" && c === "create" && parts.length === 3) {
    return classified("organizer", "/dashboard/events/create", "none");
  }
  if (a === "dashboard" && b === "events" && c && c !== "create") {
    return classified("organizer", `/${parts.map(enc).join("/")}`, "event", { eventId: c });
  }
  if (a === "dashboard" && parts.length >= 2) {
    const path = `/${parts.map(enc).join("/")}`;
    if (OWN_DASHBOARD.has(path)) {
      const kind = path.includes("celepay") || path.includes("wallet") ? "payment" : "guide";
      return classified(kind === "payment" ? "payment" : "guide", path, path.includes("wallet") ? "none" : "none");
    }
    if (isWalletPath(path)) return classified("wallet", null, "wallet_blocked");
  }

  if (parts.includes("wallet")) return classified("wallet", null, "wallet_blocked");
  return classified("unknown", null, "unknown");
}

function fromUrlOrPath(raw: string): ClassifiedQr | null {
  const looksUrl = /^https?:\/\//i.test(raw);
  const looksPath = raw.startsWith("/") && !raw.startsWith("//");
  if (!looksUrl && !looksPath) return null;

  let url: URL;
  try {
    url = looksUrl ? new URL(raw) : new URL(raw, "https://www.celeventic.com");
  } catch {
    return classified("unknown", null, "unknown");
  }
  if (url.username || url.password) return classified("unknown", null, "unknown");
  if (looksUrl) {
    const protocolOk = url.protocol === "https:" || (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname.toLowerCase()));
    if (!protocolOk || !hostAllowed(url.hostname)) return classified("unknown", null, "unknown");
  }
  const parts = url.pathname.split("/").filter(Boolean);
  return classifyParts(parts, url.searchParams, url.hash);
}

function fromBareToken(raw: string): ClassifiedQr {
  const vendorTeam = extractVendorTeamToken(raw);
  if (vendorTeam && vendorTeam === raw) {
    return classified("vendor_pass", `/vendor-pass/${enc(vendorTeam)}`, "none");
  }
  if (VENDOR_ACCESS_TOKEN.test(raw)) {
    return classified("vendor_pass", `/vendor-access/${enc(raw)}`, "none");
  }
  const pass = extractPassToken(raw);
  if (pass && pass === raw) {
    return classified("guest_pass", `/admission/${enc(pass)}`, "none", { gateToken: pass });
  }
  if (/^[A-Za-z0-9_-]{16,64}$/.test(raw)) {
    return classified("admission", `/qr/${enc(raw)}`, "none", { gateToken: raw });
  }
  return classified("unknown", null, "unknown");
}

export function classifyCeleventicQr(rawInput: string): ClassifiedQr {
  const raw = rawInput.trim().replace(/\s+/g, "");
  const early = rejectEarly(raw);
  if (early) return early;
  return fromCeleUri(raw) ?? fromUrlOrPath(raw) ?? fromBareToken(raw);
}

function recognized(kind: ScanKind, href: string): ScanResolution {
  if (kind === "payment") {
    return opened(
      kind,
      href,
      "Recognized as CelePay. This opens your payment page. It does not move money or open a wallet."
    );
  }
  if (href.startsWith("/dashboard/qr-admission")) {
    return opened(
      kind,
      href,
      kind === "ticket"
        ? "Recognized as a ticket. Opening the door scanner for an event you can scan."
        : "Recognized as admission. Opening the door scanner for an event you can scan."
    );
  }
  if (href.startsWith("/dashboard/events/")) {
    return opened(kind, href, "Recognized as an event on your account.");
  }
  return opened(kind, href, `Recognized as ${LABELS[kind]}.`);
}

/**
 * Apply grants from the existing auth checks. A missing grant never returns
 * a privileged href, a wallet path, or the scanned secret.
 */
export function applyScanAccess(input: ClassifiedQr, grants: ScanGrants = emptyGrants()): ScanResolution {
  if (input.requiresGrant === "unknown" || input.kind === "unknown") {
    return {
      outcome: "refused",
      kind: "unknown",
      label: LABELS.unknown,
      message: input.note ?? "This is not a Celeventic code. Nothing was opened.",
      href: null,
    };
  }

  if (input.requiresGrant === "wallet_blocked" || input.kind === "wallet") {
    return refused("wallet", "This code points at a wallet. Scan does not open another person's wallet or move money.");
  }

  if (input.requiresGrant === "payment_safe" || (input.kind === "payment" && !input.href)) {
    return recognized("payment", CELEPAY_SCAN_HREF);
  }

  if (input.requiresGrant === "admin") {
    if (!grants.allowAdmin || !input.href || !input.href.startsWith("/admin") || isWalletPath(input.href)) {
      return refused("admin", "This admin code is not available on your account.");
    }
    return recognized("admin", input.href);
  }

  if (input.requiresGrant === "event") {
    const href = grants.allowEvent ? safeOrganizerHref(input.href) : null;
    if (!href) return refused("organizer", "You do not have access to this event.");
    return recognized("organizer", href);
  }

  if (input.requiresGrant === "event_visibility") {
    if (grants.eventIsPublic === true && input.href && !isPrivilegedPath(input.href) && !isWalletPath(input.href)) {
      return recognized("event", input.href);
    }
    const organizer = grants.allowEvent ? safeOrganizerHref(grants.organizerHref) : null;
    if (organizer) return recognized("organizer", organizer);
    return refused("event", "You do not have access to this event.");
  }

  if (input.requiresGrant === "gate_only") {
    const href = grants.allowGate ? safeGateHref(grants.gateHref) : null;
    if (!href) {
      return refused(
        "admission",
        input.note ?? "This entry code only works for staff the organizer authorized to scan."
      );
    }
    return recognized("admission", href);
  }

  if (grants.allowGate && input.gateToken) {
    const href = safeGateHref(grants.gateHref);
    if (href) return recognized(input.kind, href);
  }

  if (!input.href || isPrivilegedPath(input.href) || isWalletPath(input.href) || input.href.includes("://")) {
    return {
      outcome: "refused",
      kind: input.kind,
      label: input.label,
      message: "This is not a Celeventic code. Nothing was opened.",
      href: null,
    };
  }

  return recognized(input.kind, input.href);
}
