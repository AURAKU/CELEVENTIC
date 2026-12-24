"use client";

import { useCallback, useEffect, useState } from "react";

export type ShellNavMode = "expanded" | "compact" | "hidden";

export const SHELL_NAV_STORAGE_KEY = "celeventic.shell-nav-mode";

export function cycleShellNavMode(mode: ShellNavMode): ShellNavMode {
  if (mode === "expanded") return "compact";
  if (mode === "compact") return "hidden";
  return "expanded";
}

export function parseShellNavMode(value: string | null | undefined): ShellNavMode {
  if (value === "compact" || value === "hidden" || value === "expanded") return value;
  return "expanded";
}

export function useShellNavMode() {
  const [mode, setMode] = useState<ShellNavMode>("expanded");
  const [desktop, setDesktop] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const apply = () => setDesktop(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    try {
      setMode(parseShellNavMode(window.localStorage.getItem(SHELL_NAV_STORAGE_KEY)));
    } catch {
      /* private mode */
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SHELL_NAV_STORAGE_KEY, mode);
    } catch {
      /* private mode */
    }
  }, [mode]);

  const cycle = useCallback(() => {
    setMode((current) => cycleShellNavMode(current));
  }, []);

  const restore = useCallback(() => {
    setMode("expanded");
  }, []);

  return { mode, setMode, cycle, restore, desktop };
}
