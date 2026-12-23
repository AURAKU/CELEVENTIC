"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/i18n/locale-provider";
import { useSession } from "next-auth/react";
import { storageGet, storageSet } from "@/lib/browser/safe-storage";

const CONSENT_KEY = "celeventic_cookie_consent";

export function CookieConsent() {
  const { t } = useLocale();
  const { data: session, status } = useSession();
  const [visible, setVisible] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const stored = storageGet(CONSENT_KEY);
    if (stored) {
      setVisible(false);
      setChecked(true);
      return;
    }

    if (status === "loading") return;

    if (session?.user) {
      fetch("/api/legal/consent")
        .then((r) => r.json())
        .then((d) => {
          const level = d.success ? d.data?.cookieConsent : null;
          if (level) {
            storageSet(CONSENT_KEY, level);
            setVisible(false);
          } else {
            setVisible(true);
          }
          setChecked(true);
        })
        .catch(() => {
          setVisible(true);
          setChecked(true);
        });
      return;
    }

    setVisible(true);
    setChecked(true);
  }, [session?.user, status]);

  // Keep the homepage launcher icons above the fixed sheet (they looked "blank"
  // when the consent bar covered the primary service row).
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (visible) {
      root.style.setProperty("--cookie-consent-pad", "7.5rem");
      root.classList.add("cookie-consent-open");
    } else {
      root.style.removeProperty("--cookie-consent-pad");
      root.classList.remove("cookie-consent-open");
    }
    return () => {
      root.style.removeProperty("--cookie-consent-pad");
      root.classList.remove("cookie-consent-open");
    };
  }, [visible]);

  async function accept(level: "essential" | "all") {
    storageSet(CONSENT_KEY, level);
    setVisible(false);

    if (session?.user) {
      await fetch("/api/legal/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "COOKIE", value: level }),
      }).catch(() => null);
    }
  }

  if (!checked || !visible) return null;

  return (
    <div
      role="dialog"
      aria-label={t("legal.cookie_title")}
      data-cookie-consent=""
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] border-t border-slate-200 bg-white/95 shadow-[0_-8px_24px_rgba(15,23,42,0.12)] backdrop-blur-md pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="pointer-events-auto mx-auto flex max-w-7xl flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-6">
        <p className="min-w-0 text-sm leading-snug text-slate-700">
          <span className="font-semibold text-slate-900">{t("legal.cookie_title")}. </span>
          {t("legal.cookie_body")}{" "}
          <Link href="/legal/cookie" className="font-medium text-brand-700 underline-offset-2 hover:underline">
            {t("legal.cookie_policy")}
          </Link>
          {" · "}
          <Link href="/legal/privacy" className="font-medium text-brand-700 underline-offset-2 hover:underline">
            {t("legal.privacy_policy")}
          </Link>
        </p>
        <div className="flex shrink-0 gap-2 sm:ml-auto">
          <Button variant="outline" className="min-h-11 flex-1 sm:flex-none" onClick={() => accept("essential")}>
            {t("legal.cookie_essential")}
          </Button>
          <Button className="min-h-11 flex-1 sm:flex-none" onClick={() => accept("all")}>
            {t("legal.cookie_accept_all")}
          </Button>
        </div>
      </div>
    </div>
  );
}
