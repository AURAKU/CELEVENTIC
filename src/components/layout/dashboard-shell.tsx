"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { DashboardSidebar } from "@/components/layout/dashboard-sidebar";
import { DashboardTopbar } from "@/components/layout/dashboard-topbar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { TermsAcceptanceGate } from "@/components/legal/terms-acceptance-gate";
import { ContextualHelpTrigger } from "@/components/celeventic-guide/contextual-help";
import { FirstRunTourHost } from "@/components/celeventic-guide/first-run-tour-host";
import { useShellNavMode } from "@/hooks/use-shell-nav-mode";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { MenuIcon } from "@/components/icons/shell-icon";

interface DashboardShellProps {
  children: React.ReactNode;
  adminBanner?: React.ReactNode;
  /** UX-1C unified dock: Home · Discover · Scan · Messages · You */
  unifiedNav?: boolean;
}

export function DashboardShell({ children, adminBanner, unifiedNav }: DashboardShellProps) {
  const [navOpen, setNavOpen] = useState(false);
  const pathname = usePathname();
  const { t } = useLocale();
  const { mode, cycle, desktop } = useShellNavMode();
  const [studioChrome, setStudioChrome] = useState(false);

  const preserveCanvas =
    pathname.startsWith("/dashboard/tickets") ||
    pathname.startsWith("/dashboard/ticketing") ||
    pathname.startsWith("/dashboard/design-studio") ||
    pathname.startsWith("/dashboard/invitations") ||
    pathname.startsWith("/dashboard/business-card") ||
    pathname.includes("/studio") ||
    pathname.startsWith("/dashboard/qr-admission") ||
    pathname.startsWith("/dashboard/scan") ||
    pathname.startsWith("/dashboard/seating");

  const immersiveStudio = preserveCanvas && desktop && !studioChrome;
  const effectiveMode = immersiveStudio ? "hidden" : mode;

  useEffect(() => {
    setNavOpen(false);
    setStudioChrome(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const overlay = navOpen && (!desktop || effectiveMode === "hidden");
    if (!overlay) {
      document.body.style.removeProperty("overflow");
      return;
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [navOpen, desktop, effectiveMode]);

  function closeNav() {
    setNavOpen(false);
    queueMicrotask(() => document.getElementById("dashboard-nav-toggle")?.focus());
  }

  function toggleNav() {
    if (desktop && effectiveMode !== "hidden") {
      cycle();
      return;
    }
    setNavOpen((open) => !open);
  }

  useEffect(() => {
    if (!navOpen) return;
    const sidebar = document.getElementById("dashboard-sidebar");
    const focusable = () =>
      sidebar
        ? [...sidebar.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])")].filter(
            (el) => !el.hasAttribute("disabled") && el.tabIndex !== -1
          )
        : [];
    focusable()[0]?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeNav();
        document.getElementById("dashboard-nav-toggle")?.focus();
        return;
      }
      if (event.key !== "Tab" || !sidebar) return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

  const tapMode = pathname.startsWith("/dashboard/business-card/tap");
  if (tapMode) {
    return (
      <>
        <TermsAcceptanceGate />
        {children}
      </>
    );
  }

  const overlayOpen = navOpen && (!desktop || effectiveMode === "hidden");

  return (
    <div
      className="app-shell relative flex min-h-app-viewport min-w-0"
      data-canvas={preserveCanvas ? "preserve" : "themed"}
      data-nav-mode={effectiveMode}
    >
      <TermsAcceptanceGate />
      {overlayOpen ? (
        <div
          className="fixed inset-0 z-[55] bg-slate-900/60 backdrop-blur-sm"
          onClick={closeNav}
          aria-hidden
        />
      ) : null}

      <Suspense fallback={null}>
        <DashboardSidebar
          open={desktop && effectiveMode !== "hidden" ? true : navOpen}
          onClose={closeNav}
          compact={effectiveMode === "compact"}
        />
      </Suspense>

      <div className="flex min-h-app-viewport min-w-0 flex-1 flex-col">
        {adminBanner}
        <DashboardTopbar
          menuOpen={navOpen}
          onMenuClick={toggleNav}
          navMode={effectiveMode}
        />
        <main className="page-scaffold-host min-w-0 flex-1 bg-dashboard p-3 pb-[max(6.75rem,calc(env(safe-area-inset-bottom)+5.75rem))] sm:p-5 lg:p-6 lg:pb-8 xl:p-8">
          <div className="page-scaffold mx-auto w-full max-w-7xl">{children}</div>
        </main>
        <MobileBottomNav unifiedNav={unifiedNav} />
        <ContextualHelpTrigger />
        <Suspense fallback={null}>
          <FirstRunTourHost />
        </Suspense>
      </div>

      {effectiveMode === "hidden" && !navOpen ? (
        <Button
          type="button"
          size="icon"
          variant="secondary"
          className="nav-restore shadow-md"
          onClick={immersiveStudio ? () => setStudioChrome(true) : () => setNavOpen(true)}
          aria-label={immersiveStudio ? t("dashboard.exit_fullscreen") : t("dashboard.nav_restore")}
        >
          <MenuIcon className="h-5 w-5" />
        </Button>
      ) : null}
    </div>
  );
}
