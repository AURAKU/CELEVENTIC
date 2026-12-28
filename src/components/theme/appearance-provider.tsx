"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  APPEARANCE_STORAGE_KEY,
  applyAppearance,
  readStoredAppearance,
  type AppearancePreference,
  type ResolvedAppearance,
} from "@/lib/theme/appearance";

interface AppearanceContextValue {
  preference: AppearancePreference;
  resolved: ResolvedAppearance;
  setPreference: (next: AppearancePreference) => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<AppearancePreference>("system");
  const [resolved, setResolved] = useState<ResolvedAppearance>("light");

  useEffect(() => {
    const stored = readStoredAppearance();
    setPreferenceState(stored);
    setResolved(applyAppearance(stored));
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const current = readStoredAppearance();
      if (current === "system") setResolved(applyAppearance("system"));
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const setPreference = useCallback((next: AppearancePreference) => {
    try {
      window.localStorage.setItem(APPEARANCE_STORAGE_KEY, next);
    } catch {
      /* private mode still applies the in-memory theme */
    }
    setPreferenceState(next);
    setResolved(applyAppearance(next));
  }, []);

  const value = useMemo(
    () => ({ preference, resolved, setPreference }),
    [preference, resolved, setPreference]
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() {
  const ctx = useContext(AppearanceContext);
  if (!ctx) {
    throw new Error("useAppearance requires AppearanceProvider");
  }
  return ctx;
}
