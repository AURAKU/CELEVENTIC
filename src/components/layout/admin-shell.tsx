"use client";

import { useEffect, useState } from "react";
import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { PreferencesMenu } from "@/components/layout/preferences-menu";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { UserAccountMenu, LogoutButton } from "@/components/layout/user-account-menu";
import { WorkspaceSwitcher } from "@/components/layout/workspace-switcher";
import { useShellNavMode } from "@/hooks/use-shell-nav-mode";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { MenuIcon } from "@/components/icons/shell-icon";

interface AdminShellProps {
  children: React.ReactNode;
}

export function AdminShell({ children }: AdminShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useLocale();
  const { mode, cycle, desktop } = useShellNavMode();
  const overlayOpen = mobileOpen && (!desktop || mode === "hidden");

  useEffect(() => {
    if (!overlayOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [overlayOpen]);

  function toggleNav() {
    if (desktop && mode !== "hidden") {
      cycle();
      return;
    }
    setMobileOpen((open) => !open);
  }

  const navLabel =
    mode === "expanded"
      ? t("dashboard.nav_mode_compact")
      : mode === "compact"
        ? t("dashboard.nav_mode_hide")
        : mobileOpen
          ? t("dashboard.close_menu")
          : t("dashboard.nav_restore");

  return (
    <div className="app-shell flex min-h-app-viewport" data-canvas="themed" data-nav-mode={mode}>
      {overlayOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
          aria-hidden
        />
      )}

      <AdminSidebar
        mobileOpen={desktop && mode !== "hidden" ? true : mobileOpen}
        onClose={() => setMobileOpen(false)}
        compact={mode === "compact"}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="shell-bar sticky top-0 z-30 flex h-14 sm:h-16 items-center gap-2 border-b backdrop-blur-xl px-3 sm:px-4 lg:px-8 pt-[env(safe-area-inset-top)]">
          <button
            type="button"
            onClick={toggleNav}
            className="shell-control inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl transition-colors touch-manipulation shrink-0"
            aria-label={navLabel}
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <span className="text-sm font-semibold flex-1 min-w-0 truncate text-[color:var(--cele-ink)]">
            Admin Control Center
          </span>
          <WorkspaceSwitcher compact />
          <NotificationBell />
          <PreferencesMenu compact />
          <div className="hidden sm:block pl-2 border-l border-[color:var(--shell-border)]">
            <UserAccountMenu compact />
          </div>
          <div className="sm:hidden pl-1 border-l border-[color:var(--shell-border)]">
            <LogoutButton showLabel={false} />
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-6 lg:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] min-w-0 bg-dashboard page-scaffold-host">
          <div className="page-scaffold mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>

      {mode === "hidden" && !mobileOpen ? (
        <Button
          type="button"
          size="icon"
          variant="secondary"
          className="nav-restore shadow-md"
          onClick={() => setMobileOpen(true)}
          aria-label={t("dashboard.nav_restore")}
        >
          <MenuIcon className="h-5 w-5" />
        </Button>
      ) : null}
    </div>
  );
}
