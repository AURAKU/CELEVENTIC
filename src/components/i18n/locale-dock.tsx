"use client";

import { usePathname } from "next/navigation";
import { PreferencesMenu } from "@/components/layout/preferences-menu";

const HIDDEN_PATH = /\/present(?:\/|$)/;

/**
 * Language and currency control for pages that do not mount a header menu
 * (guest CeleYou, invite ceremony, public event, auth, memorial). Hidden when
 * chrome already has PreferencesMenu via [data-celeventic-prefs].
 *
 * Bottom-left with safe-area so public heroes (cover photo, type chip) stay
 * clear. Home-dock / cookie-sheet clearance lives in globals.css.
 */
export function LocaleDock() {
  const pathname = usePathname() ?? "";
  if (HIDDEN_PATH.test(pathname)) return null;

  return (
    <div
      data-celeventic-locale-dock=""
      className="celeventic-locale-dock pointer-events-none fixed top-auto right-auto z-[45] left-[max(1rem,env(safe-area-inset-left))] bottom-[max(1rem,env(safe-area-inset-bottom),var(--locale-dock-clearance-home,0px),var(--locale-dock-clearance-cookie,0px))] transition-[bottom] duration-300 ease-out motion-reduce:transition-none"
    >
      <div className="pointer-events-auto">
        <PreferencesMenu compact iconOnly chrome={false} panelPlacement="above" />
      </div>
    </div>
  );
}
