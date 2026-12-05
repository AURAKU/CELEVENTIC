/** Five-tab mobile navigation — Home · Discover · Scan · Messages · You */

export const MOBILE_TAB_ROUTES = [
  { key: "home", path: "/(tabs)/home", label: "Home" },
  { key: "discover", path: "/(tabs)/discover", label: "Discover" },
  { key: "scan", path: "/(tabs)/scan", label: "Scan" },
  { key: "messages", path: "/(tabs)/messages", label: "Messages" },
  { key: "you", path: "/(tabs)/you", label: "You" },
] as const;

export type MobileTabKey = (typeof MOBILE_TAB_ROUTES)[number]["key"];

/** Scan is a classifier entrypoint — never silent financial authorization */
export const SCAN_SAFETY_RULE =
  "A scan must never silently authorize a financial transaction or disclose private information.";