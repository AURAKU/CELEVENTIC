"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CeleYouUsernameField } from "@/components/digital-business-card/celeyou-username-field";
import { useLocale } from "@/components/i18n/locale-provider";
import { getCeleYouShareOrigin } from "@/lib/app-url";
import { localizeCeleYouUsernameCopy } from "@/lib/dashboard/organizer-chrome-i18n";

type Identity = {
  displayName: string;
  username: string | null;
  publicPath: string | null;
  primaryCardId: string | null;
  needsUsername: boolean;
  cards: Array<{ id: string; slug: string; displayName: string; company: string | null }>;
  cardPage?: number;
  cardPages?: number;
  cardTotal?: number;
};

export function CeleYouUsernameSettings({ displayName }: { displayName: string }) {
  const { t } = useLocale();
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [username, setUsername] = useState("");
  const [primaryCardId, setPrimaryCardId] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cardPage, setCardPage] = useState(1);
  const origin = getCeleYouShareOrigin();

  useEffect(() => {
    void fetch(`/api/digital-business-cards/username?cardPage=${cardPage}`)
      .then(async (res) => (res.ok ? ((await res.json()) as { data?: Identity }).data : null))
      .then((data) => {
        if (!data) return;
        setIdentity(data);
        setUsername(data.username ?? "");
        setPrimaryCardId(data.primaryCardId ?? data.cards[0]?.id ?? "");
        const returned = Number(data.cardPage ?? cardPage);
        setCardPage((current) => (current === returned ? current : returned));
      })
      .catch(() => undefined);
  }, [cardPage]);

  async function save(confirm = false) {
    setSaving(true);
    setError(null);
    setMessage(null);
    const res = await fetch("/api/digital-business-cards/username", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username,
        confirm,
        primaryCardId: primaryCardId || undefined,
        displayName,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      error?: string;
      needsConfirm?: boolean;
      data?: Identity;
    };
    setSaving(false);
    if (res.status === 409 && json.needsConfirm) {
      setConfirming(true);
      setError(localizeCeleYouUsernameCopy(json.error ?? "Confirm this username change.", t));
      return;
    }
    if (!res.ok) {
      setError(localizeCeleYouUsernameCopy(json.error ?? "Could not save that username.", t));
      return;
    }
    setConfirming(false);
    if (json.data) setUsername(json.data.username ?? username);
    const refreshed = await fetch(`/api/digital-business-cards/username?cardPage=${cardPage}`);
    if (refreshed.ok) {
      const next = ((await refreshed.json()) as { data?: Identity }).data;
      if (next) setIdentity(next);
    }
    setMessage(t("dashboard.cyu_saved"));
  }

  async function savePrimary() {
    if (!primaryCardId) return;
    setSaving(true);
    setError(null);
    const res = await fetch("/api/digital-business-cards/username", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ primaryCardId }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; data?: Identity };
    setSaving(false);
    if (!res.ok) {
      setError(localizeCeleYouUsernameCopy(json.error ?? "Could not set the primary card.", t));
      return;
    }
    const refreshed = await fetch(`/api/digital-business-cards/username?cardPage=${cardPage}`);
    if (refreshed.ok) {
      const next = ((await refreshed.json()) as { data?: Identity }).data;
      if (next) {
        setIdentity(next);
        setPrimaryCardId(next.primaryCardId ?? primaryCardId);
      }
    } else if (json.data) {
      setIdentity(json.data);
    }
    setMessage(t("dashboard.cyu_primary_ok"));
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("dashboard.cyu_title")}</CardTitle>
        <CardDescription>{t("dashboard.cyu_lede")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <CeleYouUsernameField
          value={username}
          onChange={(next) => {
            setUsername(next);
            setConfirming(false);
          }}
          displayName={displayName}
          currentUsername={identity?.username}
          publicOrigin={origin}
        />
        {identity?.cards.length ? (
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="celeyou-primary-card">
              {t("dashboard.cyu_primary")}
            </label>
            <select
              id="celeyou-primary-card"
              className="flex h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              value={primaryCardId}
              onChange={(event) => setPrimaryCardId(event.target.value)}
            >
              {identity.cards.map((card) => (
                <option key={card.id} value={card.id}>
                  {card.displayName}
                  {card.company ? ` · ${card.company}` : ""}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500">
              {t("dashboard.cyu_opens", {
                username: identity.username || t("dashboard.cyu_yourname"),
              })}
            </p>
            {(identity.cardPages ?? 1) > 1 ? (
              <p className="flex items-center gap-3 text-xs text-slate-500">
                <span>
                  {t("dashboard.cyu_page", {
                    page: identity.cardPage ?? cardPage,
                    pages: identity.cardPages ?? 1,
                  })}
                </span>
                <button
                  type="button"
                  className="font-semibold text-[#0B8A83] disabled:opacity-40"
                  disabled={(identity.cardPage ?? cardPage) <= 1}
                  onClick={() => setCardPage((current) => Math.max(1, current - 1))}
                >
                  {t("dashboard.cyu_prev")}
                </button>
                <button
                  type="button"
                  className="font-semibold text-[#0B8A83] disabled:opacity-40"
                  disabled={(identity.cardPage ?? cardPage) >= (identity.cardPages ?? 1)}
                  onClick={() => setCardPage((current) => current + 1)}
                >
                  {t("dashboard.cyu_next")}
                </button>
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            className="bg-[#0B8A83]"
            disabled={saving || username.trim().length < 3}
            onClick={() => void save(confirming)}
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : confirming ? (
              t("dashboard.cyu_confirm")
            ) : (
              t("dashboard.cyu_save")
            )}
          </Button>
          {identity?.cards.length ? (
            <Button type="button" variant="outline" disabled={saving || !primaryCardId} onClick={() => void savePrimary()}>
              {t("dashboard.cyu_save_primary")}
            </Button>
          ) : null}
        </div>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      </CardContent>
    </Card>
  );
}
