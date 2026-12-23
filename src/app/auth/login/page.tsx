"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import Link from "next/link";
import { resolveAuthCallbackUrl } from "@/lib/auth/logout";
import { safeNextPath } from "@/lib/auth/safe-next-path";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff } from "lucide-react";
import { useLocale } from "@/components/i18n/locale-provider";

export default function LoginPage() {
  const { t } = useLocale();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [passkeyAvailable, setPasskeyAvailable] = useState(false);

  useEffect(() => {
    setPasskeyAvailable(browserSupportsWebAuthn());
  }, []);

  async function handlePasskey() {
    setLoading(true);
    setError("");
    try {
      const optionsRes = await fetch("/api/v2/security/webauthn/login/options", { method: "POST" });
      const optionsBody = await optionsRes.json();
      if (!optionsRes.ok) throw new Error(optionsBody.error || t("security.passkey_unavailable"));
      const assertion = await startAuthentication({ optionsJSON: optionsBody.data });
      const verifyRes = await fetch("/api/v2/security/webauthn/login/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          response: assertion,
          expectedChallenge: optionsBody.data.challenge,
        }),
      });
      const verifyBody = await verifyRes.json();
      if (!verifyRes.ok) throw new Error(verifyBody.error || t("security.passkey_unavailable"));
      const result = await signIn("passkey", { ticket: verifyBody.data.ticket, redirect: false });
      if (result?.error) throw new Error(result.error);
      const params = new URLSearchParams(window.location.search);
      const dest = safeNextPath(params.get("callbackUrl") || params.get("next")) || "/dashboard";
      window.location.assign(`${window.location.origin}${dest.startsWith("/") ? dest : `/${dest}`}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("security.passkey_unavailable"));
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const result = await signIn("credentials", {
      identifier,
      password,
      redirect: false,
    });

    if (result?.error) {
      setError(result.error === "CredentialsSignin" ? t("auth.wrong_credentials") : result.error);
      setLoading(false);
      return;
    }

    const res = await fetch("/api/auth/session");
    const session = await res.json();
    const adminRoles = ["SUPER_ADMIN", "ADMIN"];
    const params = new URLSearchParams(window.location.search);
    const dest =
      safeNextPath(params.get("callbackUrl") || params.get("next")) ||
      (adminRoles.includes(session?.user?.role ?? "") ? "/admin" : "/dashboard");
    // Hard navigation after credentials: soft router.push can stall on /auth/login
    // even when the session cookie is already established (Phase 10.2G G3).
    // Use same-origin absolute URL to avoid NEXT_PUBLIC_APP_URL host/port mismatches
    // (e.g. localhost vs 127.0.0.1) during local acceptance.
    const normalized = dest.startsWith("/") ? dest : `/${dest}`;
    window.location.assign(`${window.location.origin}${normalized}`);
  }

  return (
    <AuthLayout
      title={t("auth.welcome_back")}
      subtitle={t("auth.sign_in_subtitle")}
      panelTitle={t("auth.pick_up")}
      panelBody={t("auth.pick_up_body")}
      showGuideSteps={false}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-600">{error}</div>
        )}
        <div className="space-y-2">
          <Label htmlFor="identifier">{t("auth.email_or_phone")}</Label>
          <Input
            id="identifier"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="you@example.com or +233..."
            required
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">{t("auth.password")}</Label>
            <Link href="/auth/forgot-password" className="text-xs text-brand-600 hover:underline font-medium">
              {t("auth.forgot_password")}
            </Link>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="pr-12"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              aria-label={showPassword ? t("auth.hide_password") : t("auth.show_password")}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? t("auth.signing_in") : t("common.sign_in")}
        </Button>
      </form>

      <div className="relative my-7">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-200" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-white px-3 text-slate-500">{t("auth.or_continue")}</span>
        </div>
      </div>

      <Button
        variant="outline"
        className="w-full"
        onClick={() => {
          const params = new URLSearchParams(window.location.search);
          const dest =
            safeNextPath(params.get("callbackUrl") || params.get("next")) || "/dashboard";
          void signIn("google", { callbackUrl: resolveAuthCallbackUrl(dest) });
        }}
      >
        <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24">
          <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
          <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
          <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
        {t("auth.continue_google")}
      </Button>

      {passkeyAvailable ? (
        <Button variant="outline" className="w-full mt-3" disabled={loading} onClick={() => void handlePasskey()}>
          {t("security.sign_in_passkey")}
        </Button>
      ) : null}

      <p className="text-center text-sm text-slate-500 mt-7">
        {t("auth.new_here")}{" "}
        <Link href="/auth/register" className="text-brand-600 font-semibold hover:underline">
          {t("auth.create_free")}
        </Link>
        <span className="block mt-1 text-xs">{t("auth.about_a_minute")}</span>
      </p>
    </AuthLayout>
  );
}
