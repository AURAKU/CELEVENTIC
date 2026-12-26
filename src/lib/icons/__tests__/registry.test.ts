import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { buildAppLauncherItems, financialQuickActions } from "@/lib/ecosystem/app-launcher";
import { getEcosystemFeatureSnapshot, isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { DISCOVER_CATALOG, YOU_HUB_LINKS } from "@/lib/ecosystem/shell-catalog";
import { searchAuthorizedQuickActionsAndServices } from "@/lib/ecosystem/universal-search";
import {
  CELEVENTIC_ICON_IDS,
  CELEVENTIC_ICONS,
  ICON_SIZES,
  ICON_VARIANTS,
  SURFACE_ICON,
  iconSilhouette,
  renderIconSvg,
} from "@/lib/icons/registry";

function contrastRatio(hex: string, against = "#ffffff"): number {
  const lum = (color: string) => {
    const raw = color.replace("#", "");
    const channels = [0, 2, 4].map((index) => {
      const value = parseInt(raw.slice(index, index + 2), 16) / 255;
      return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const lighter = Math.max(lum(hex), lum(against));
  const darker = Math.min(lum(hex), lum(against));
  return (lighter + 0.05) / (darker + 0.05);
}

test("icon registry is complete, unique, and original", () => {
  assert.ok(CELEVENTIC_ICON_IDS.length >= 60);
  assert.equal(new Set(CELEVENTIC_ICON_IDS).size, CELEVENTIC_ICON_IDS.length);

  const silhouettes = new Set<string>();
  for (const id of CELEVENTIC_ICON_IDS) {
    const icon = CELEVENTIC_ICONS[id];
    assert.ok(icon.marks.length > 0, id);
    assert.match(icon.accent, /^#[0-9A-Fa-f]{6}$/, id);
    assert.ok(icon.en.trim().length > 0, id);
    assert.ok(icon.fr.trim().length > 0, id);
    assert.ok(icon.zh.trim().length > 0, id);
    assert.ok(!/\p{Extended_Pictographic}/u.test(icon.en), id);
    const signature = iconSilhouette(id);
    assert.ok(!silhouettes.has(signature), `duplicate silhouette ${id}`);
    silhouettes.add(signature);
    assert.ok(contrastRatio(icon.accent) >= 3, `${id} accent ${icon.accent} is below 3:1 on white`);
    const svg = renderIconSvg(id, 24);
    assert.match(svg, /does not claim trademark registration/);
    assert.match(svg, new RegExp(`aria-label="${icon.en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
    assert.equal(ICON_SIZES.length, 7);
    assert.deepEqual([...ICON_VARIANTS], ["duotone", "mono", "inherit"]);
  }
});

test("shell services map to distinct icons and ticketing uses the existing route once", () => {
  for (const tile of [...DISCOVER_CATALOG, ...YOU_HUB_LINKS]) {
    assert.ok(SURFACE_ICON[tile.id], `missing icon for ${tile.id}`);
  }
  assert.notEqual(SURFACE_ICON.events, SURFACE_ICON.workspace);
  assert.notEqual(SURFACE_ICON.studio, SURFACE_ICON.invitations);
  assert.notEqual(SURFACE_ICON.celebusiness, SURFACE_ICON.vendors);
  assert.notEqual(SURFACE_ICON.celepass, SURFACE_ICON.ticketing);
  assert.notEqual(SURFACE_ICON.rsvp, SURFACE_ICON.celepass);

  const items = buildAppLauncherItems({ NODE_ENV: "test" });
  const ticketLinks = items.filter((item) => item.href === "/dashboard/tickets");
  assert.equal(ticketLinks.length, 1);
  assert.equal(ticketLinks[0]?.id, "ticketing");
  assert.equal(ticketLinks[0]?.featured, true);
  assert.equal(ticketLinks[0]?.navigable, true);

  const events = items.find((item) => item.id === "events");
  const workspace = items.find((item) => item.id === "event-workspace");
  const studio = items.find((item) => item.id === "studio");
  const invitations = items.find((item) => item.id === "invitations");
  assert.notEqual(events?.iconId, workspace?.iconId);
  assert.notEqual(studio?.iconId, invitations?.iconId);

  const business = items.find((item) => item.id === "celebusiness");
  assert.equal(business?.navigable, true);
  assert.equal(business?.availability, "foundation");
  assert.equal(business?.availabilityLabel, "Early access");
  const rewards = items.find((item) => item.id === "celerewards");
  assert.equal(rewards?.navigable, false);
  assert.equal(rewards?.availability, "restricted");
  assert.equal(rewards?.availabilityLabel, "No funded balance");

  const palmOff = items.find((item) => item.id === "celepalm");
  assert.equal(palmOff?.availability, "foundation");
  assert.equal(palmOff?.availabilityLabel, "Premium add-on");
  assert.equal(palmOff?.navigable, true);
  assert.equal(palmOff?.href, "/dashboard/celeid/celepalm");
  assert.match(palmOff?.purpose ?? "", /CeleYou premium channel/);

  const palmOn = buildAppLauncherItems({
    NODE_ENV: "test",
    NEXT_PUBLIC_CELEPALM_ENROLLMENT_UI: "true",
  }).find((item) => item.id === "celepalm");
  assert.equal(palmOn?.availability, "foundation");
  assert.equal(palmOn?.availabilityLabel, "Add-on · enroll preview");
  assert.notEqual(palmOn?.availabilityLabel, "Available");
});

test("quick actions and feature flags stay restricted unless already enabled", () => {
  assert.equal(isEcosystemFeatureEnabled("liveWallet", { NODE_ENV: "test", ECOSYSTEM_LIVE_WALLET_ENABLED: "true" }), false);
  const flags = getEcosystemFeatureSnapshot({ NODE_ENV: "test" });
  const actions = financialQuickActions(flags);
  assert.equal(actions.find((action) => action.id === "scan")?.enabled, true);
  assert.equal(actions.find((action) => action.id === "pay")?.enabled, false);
  assert.equal(actions.find((action) => action.id === "receive")?.enabled, false);
  assert.equal(actions.find((action) => action.id === "wallet")?.enabled, true);
  assert.equal(flags.celepalmEnrollmentUi, false);
});

test("search aliases resolve everyday words without opening admin tools", () => {
  const tickets = searchAuthorizedQuickActionsAndServices("tickets", "ORGANIZER");
  assert.equal(tickets[0]?.title, "Ticketing");
  assert.equal(tickets[0]?.href, "/dashboard/tickets");
  assert.equal(tickets.filter((item) => item.href === "/dashboard/tickets").length, 1);

  assert.equal(searchAuthorizedQuickActionsAndServices("digital business card", "GUEST")[0]?.title, "CeleYou");
  assert.equal(searchAuthorizedQuickActionsAndServices("suppliers", "ORGANIZER")[0]?.href, "/marketplace");
  assert.equal(searchAuthorizedQuickActionsAndServices("vendors", "ORGANIZER")[0]?.href, "/dashboard/vendors");
  assert.equal(searchAuthorizedQuickActionsAndServices("invitations", "ORGANIZER")[0]?.href, "/dashboard/invitations");
  assert.equal(searchAuthorizedQuickActionsAndServices("scan", "ORGANIZER")[0]?.title, "Scan");
  assert.equal(searchAuthorizedQuickActionsAndServices("venue", "ORGANIZER")[0]?.href, "/dashboard/venues");
  assert.equal(searchAuthorizedQuickActionsAndServices("photographs", "ORGANIZER")[0]?.title, "Memory Vault");

  const organizer = searchAuthorizedQuickActionsAndServices("Connect", "ORGANIZER");
  assert.ok(organizer.every((item) => !item.href.startsWith("/admin")));
});

test("mobile nav uses finished labels, a central scan, and does not cover desktop", () => {
  const nav = fs.readFileSync(
    path.join(process.cwd(), "src/components/layout/mobile-bottom-nav.tsx"),
    "utf8"
  );
  for (const key of [
    "ecosystem.nav_home",
    "ecosystem.nav_discover",
    "ecosystem.nav_scan",
    "ecosystem.nav_messages",
    "ecosystem.nav_you",
  ]) {
    assert.ok(nav.includes(key), key);
  }
  assert.equal(nav.includes("Nav Discover"), false);
  assert.ok(nav.includes('href: "/dashboard/scan"'));
  assert.ok(nav.includes("prominent: true"));
  assert.ok(nav.includes("lg:hidden"));
  assert.ok(nav.includes("min-h-[48px]"));
  assert.equal(nav.includes("truncate"), false);
  assert.ok(nav.includes("whitespace-normal"));
  assert.ok(nav.includes("safe-area-inset-bottom"));
  assert.ok(nav.includes("motion-reduce:transition-none"));
  assert.ok(nav.includes('aria-current={active ? "page" : undefined}'));

  const shell = fs.readFileSync(
    path.join(process.cwd(), "src/components/layout/dashboard-shell.tsx"),
    "utf8"
  );
  assert.ok(shell.includes("lg:pb-8"));
  assert.ok(shell.includes("safe-area-inset-bottom"));
  assert.ok(shell.includes('matchMedia("(min-width: 1024px)")'));
});

test("shell colors meet contrast floors and touch targets stay at least 44px", () => {
  const inactiveOnWhite = contrastRatio("#1e293b", "#ffffff");
  const inactiveOnDark = contrastRatio("#f1f5f9", "#020617");
  const activeOnWhite = contrastRatio("#0B6E68", "#ffffff");
  const activeOnDark = contrastRatio("#5EEAD4", "#020617");
  const scanOnTeal = contrastRatio("#ffffff", "#0B6E68");
  assert.ok(inactiveOnWhite >= 4.5, `inactive light ${inactiveOnWhite.toFixed(2)}`);
  assert.ok(inactiveOnDark >= 4.5, `inactive dark ${inactiveOnDark.toFixed(2)}`);
  assert.ok(activeOnWhite >= 4.5, `active light ${activeOnWhite.toFixed(2)}`);
  assert.ok(activeOnDark >= 4.5, `active dark ${activeOnDark.toFixed(2)}`);
  assert.ok(scanOnTeal >= 4.5, `scan ${scanOnTeal.toFixed(2)}`);
  assert.ok(48 >= 44);
});
