export const APPEARANCE_STORAGE_KEY = "celeventic.appearance.v1";
export const APPEARANCE_VALUES = ["system", "light", "dark"] as const;
export type AppearancePreference = (typeof APPEARANCE_VALUES)[number];
export type ResolvedAppearance = "light" | "dark";

export function isAppearancePreference(value: string | null | undefined): value is AppearancePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function resolveAppearance(
  preference: AppearancePreference,
  systemDark: boolean
): ResolvedAppearance {
  if (preference === "light" || preference === "dark") return preference;
  return systemDark ? "dark" : "light";
}

export function readStoredAppearance(): AppearancePreference {
  if (typeof window === "undefined") return "system";
  try {
    const stored = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    return isAppearancePreference(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

export function applyAppearance(preference: AppearancePreference): ResolvedAppearance {
  const systemDark =
    typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = resolveAppearance(preference, systemDark);
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.appearance = preference;
    document.documentElement.style.colorScheme = resolved;
  }
  return resolved;
}

/** Runs before paint so the first frame matches the saved preference. */
export const APPEARANCE_BOOT_SCRIPT = `(function(){try{var k=${JSON.stringify(APPEARANCE_STORAGE_KEY)};var p=localStorage.getItem(k);if(p!=="light"&&p!=="dark"&&p!=="system")p="system";var dark=p==="dark"||(p==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.dataset.theme=dark?"dark":"light";r.dataset.appearance=p;r.style.colorScheme=dark?"dark":"light";}catch(e){}})();`;
