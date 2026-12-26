"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { DashboardSidebar } from "@/components/layout/dashboard-sidebar";
import { DashboardTopbar } from "@/components/layout/dashboard-topbar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { TermsAcceptanceGate } from "@/components/legal/terms-acceptance-gate";
import { ContextualHelpTrigger } from "@/components/celeventic-guide/contextual-help";
import { FirstRunTourHost } from "@/components/celeventic-guide/first-run-tour-host";

interface DashboardShellProps {
  children: React.ReactNode;
  adminBanner?: React.ReactNode;
  /** UX-1C unified dock: Home · Discover · Scan · Messages · You */
  unifiedNav?: boolean;
}

/**
 * Same drawer pattern on phone, tablet, laptop, and desktop:
 * page stays full width; menu slides over; closing leaves no left gap.
 */
export function DashboardShell({ children, adminBanner, unifiedNav }: DashboardShellProps) {
  const [navOpen, setNavOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!navOpen) {
      document.body.style.removeProperty("overflow");
      return;
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [navOpen]);

  function closeNav() {
    setNavOpen(false);
    queueMicrotask(() => document.getElementById("dashboard-nav-toggle")?.focus());
  }

  function toggleNav() {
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

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const releaseOverlay = () => {
      if (media.matches) setNavOpen(false);
    };
    releaseOverlay();
    media.addEventListener("change", releaseOverlay);
    return () => media.removeEventListener("change", releaseOverlay);
  }, []);

  const tapMode = pathname.startsWith("/dashboard/business-card/tap");
  if (tapMode) {
    return (
      <>
        <TermsAcceptanceGate />
        {children}
      </>
    );
  }

  const preserveCanvas =
    pathname.startsWith("/dashboard/tickets") ||
    pathname.startsWith("/dashboard/ticketing") ||
    pathname.startsWith("/dashboard/design-studio") ||
    pathname.startsWith("/dashboard/invitations") ||
    pathname.startsWith("/dashboard/business-card") ||
    pathname.includes("/studio");

  return (
    <div
      className="app-shell relative flex min-h-app-viewport min-w-0"
      data-canvas={preserveCanvas ? "preserve" : "themed"}
    >
      <TermsAcceptanceGate />
      {navOpen ? (
        <div
          className="fixed inset-0 z-[55] bg-slate-900/60 backdrop-blur-sm lg:hidden"
          onClick={closeNav}
          aria-hidden
        />
      ) : null}

      <Suspense fallback={null}>
        <DashboardSidebar open={navOpen} onClose={closeNav} />
      </Suspense>

      <div className="flex min-h-app-viewport min-w-0 flex-1 flex-col">
        {adminBanner}
        <DashboardTopbar menuOpen={navOpen} onMenuClick={toggleNav} />
        <main className="page-scaffold-host min-w-0 flex-1 bg-dashboard p-3 pb-[max(6.75rem,calc(env(safe-area-inset-bottom)+5.75rem))] sm:p-5 lg:p-6 lg:pb-8 xl:p-8">
          <div className="page-scaffold mx-auto w-full max-w-7xl">{children}</div>
        </main>
        <MobileBottomNav unifiedNav={unifiedNav} />
        <ContextualHelpTrigger />
        <Suspense fallback={null}>
          <FirstRunTourHost />
        </Suspense>
      </div>
    </div>
  );
}
