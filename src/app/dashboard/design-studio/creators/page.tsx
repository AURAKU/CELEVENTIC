"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/components/i18n/locale-provider";
import { HelpLink } from "@/components/layout/help-link";

interface MeResponse {
  profile: {
    displayName: string;
    username: string;
    bio: string | null;
    countryCode: string | null;
    payoutEligibility: string;
    isVerified: boolean;
  } | null;
  onboarded: boolean;
  payoutUnavailableReason: string;
  celeYouUsername: string | null;
}

export default function CreatorsOnboardingPage() {
  const { t } = useLocale();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/creators/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setMe(d.data);
      });
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const res = await fetch("/api/creators/me", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: form.get("displayName"),
        username: form.get("username"),
        bio: form.get("bio"),
        countryCode: form.get("countryCode"),
        acceptTerms: form.get("acceptTerms") === "on",
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(data.error || "Could not join.");
      return;
    }
    const next = await fetch("/api/creators/me").then((r) => r.json());
    if (next.success) setMe(next.data);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">{t("creators.nav")}</p>
        <h1 className="page-heading">{t("creators.onboard_title")}</h1>
        <p className="page-subtitle">{t("creators.tagline")}</p>
        <p className="text-sm text-slate-500 mt-2">{t("creators.onboard_lede")}</p>
        <p className="text-sm text-slate-500 mt-2">{t("creators.split_policy")}</p>
        <p className="text-sm text-slate-500">{t("creators.split_explain_gross_net")}</p>
        <p className="text-sm text-slate-500">{t("creators.registration_free")}</p>
        <p className="text-sm text-slate-500">{t("creators.no_compulsory_subscription")}</p>
        <p className="text-sm text-slate-500">{t("creators.ip_owner_copy")}</p>
        <HelpLink href="/guide/celeventic-creators" />
      </div>

      {me?.onboarded && me.profile ? (
        <Card className="card-glow">
          <CardHeader>
            <CardTitle>{t("creators.workspace")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="font-semibold">{me.profile.displayName}</p>
            <p className="text-sm text-slate-500">@{me.profile.username}</p>
            {me.celeYouUsername ? (
              <p className="text-sm">
                CeleYou · @{me.celeYouUsername}
              </p>
            ) : null}
            <p className="text-sm rounded-lg bg-amber-50 text-amber-950 p-3">{t("creators.payouts_unavailable")}</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href="/dashboard/design-studio/builder/new">{t("dashboard.dst_blank")}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/dashboard/design-studio/creators/earnings">{t("creators.earnings_title")}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href={`/creators/${me.profile.username}`}>{t("creators.public_profile")}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/guide/celeventic-creators">{t("creators.support")}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-6">
            <form className="space-y-4" onSubmit={onSubmit}>
              <label className="block space-y-1 text-sm">
                <span>{t("creators.display_name")}</span>
                <Input name="displayName" required minLength={2} />
              </label>
              <label className="block space-y-1 text-sm">
                <span>{t("creators.username")}</span>
                <Input name="username" required minLength={3} placeholder="ama.studio" />
              </label>
              <label className="block space-y-1 text-sm">
                <span>{t("creators.country")}</span>
                <Input name="countryCode" maxLength={2} placeholder="GH" />
              </label>
              <label className="block space-y-1 text-sm">
                <span>{t("creators.bio")}</span>
                <Input name="bio" maxLength={280} />
              </label>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="acceptTerms" required className="mt-1" />
                <span>{t("creators.accept_terms")}</span>
              </label>
              {error ? <p className="text-sm text-red-600">{error}</p> : null}
              <Button type="submit" disabled={saving}>
                {t("creators.join")}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
