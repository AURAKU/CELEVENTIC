"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  localizeCalendarAccountStatus,
  localizeCalendarKind,
  localizeCalendarProvider,
} from "@/lib/dashboard/organizer-chrome-i18n";

type Item = {
  id: string;
  title: string;
  kind: string;
  startsAt: string;
  endsAt: string;
  location: string | null;
};

function dateLocale(locale: string) {
  if (locale === "fr") return "fr-FR";
  if (locale === "zh") return "zh-CN";
  return "en-GB";
}

export function CalendarClient() {
  const { t, locale } = useLocale();
  const [view, setView] = useState<"day" | "week" | "month" | "year">("week");
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Array<{ provider: string; status: string }>>([]);
  const [busy, setBusy] = useState(false);
  const intlLocale = dateLocale(locale);

  const load = useCallback(async () => {
    const res = await fetch(`/api/v2/celepocket/calendar?view=${view}&page=${page}`);
    const d = await res.json();
    if (!d.success) return;
    setItems(d.data.items ?? []);
    setTotal(Number(d.data.total ?? 0));
    setPages(Number(d.data.pages ?? 1));
    const returned = Number(d.data.page ?? page);
    setPage((current) => (current === returned ? current : returned));
  }, [view, page]);

  const loadAccounts = useCallback(async () => {
    const res = await fetch("/api/v2/celepocket/calendar/accounts");
    const d = await res.json();
    if (d.success) setAccounts(d.data.accounts ?? []);
  }, []);

  useEffect(() => {
    void load();
    void loadAccounts();
  }, [load, loadAccounts]);

  async function create() {
    setBusy(true);
    setStatus(null);
    const startsAt = new Date();
    startsAt.setMinutes(0, 0, 0);
    startsAt.setHours(startsAt.getHours() + 1);
    const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
    const res = await fetch("/api/v2/celepocket/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        kind: "APPOINTMENT",
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        timezone: "Africa/Accra",
        idempotencyKey: `ui-${Date.now()}`,
      }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) {
      setStatus(d.error || t("dashboard.pkt_cal_failed"));
      return;
    }
    setStatus(
      d.data.conflictCount
        ? t("dashboard.pkt_cal_created_conflicts", { n: d.data.conflictCount })
        : t("dashboard.pkt_cal_created")
    );
    setTitle("");
    await load();
  }

  const viewLabel = (value: "day" | "week" | "month" | "year") =>
    t(`dashboard.pkt_cal_${value}`);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(["day", "week", "month", "year"] as const).map((v) => (
          <Button
            key={v}
            size="sm"
            variant={view === v ? "default" : "outline"}
            onClick={() => {
              if (v === view) return;
              setView(v);
              setPage(1);
            }}
          >
            {viewLabel(v)}
          </Button>
        ))}
      </div>

      <section className="space-y-2 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <Label>{t("dashboard.pkt_cal_new")}</Label>
        <Input className="min-h-[44px]" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Button
          className="min-h-[44px] w-full"
          disabled={busy || title.trim().length < 1}
          onClick={() => void create()}
        >
          {t("dashboard.pkt_cal_add")}
        </Button>
      </section>

      <ul className="space-y-2">
        {total === 0 ? (
          <li className="text-sm text-slate-500">{t("dashboard.pkt_cal_empty_view", { view: viewLabel(view) })}</li>
        ) : items.length === 0 ? (
          <li className="text-sm text-slate-500">{t("dashboard.pkt_cal_empty_page")}</li>
        ) : (
          items.map((item) => (
            <li key={item.id} className="rounded-2xl border border-slate-200 p-3 text-sm dark:border-slate-800">
              <p className="font-semibold">{item.title}</p>
              <p className="text-xs text-slate-500">
                {localizeCalendarKind(item.kind, t)} · {new Date(item.startsAt).toLocaleString(intlLocale)} –{" "}
                {new Date(item.endsAt).toLocaleTimeString(intlLocale)}
              </p>
            </li>
          ))
        )}
      </ul>
      {pages > 1 ? (
        <p className="flex items-center gap-3 text-sm text-slate-600">
          <span>
            {t("dashboard.pkt_cal_page", { page, pages })}
          </span>
          <button
            type="button"
            className="font-semibold text-[#0B8A83] disabled:opacity-40"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            {t("dashboard.pkt_cal_prev")}
          </button>
          <button
            type="button"
            className="font-semibold text-[#0B8A83] disabled:opacity-40"
            disabled={page >= pages}
            onClick={() => setPage((current) => current + 1)}
          >
            {t("dashboard.pkt_cal_next")}
          </button>
        </p>
      ) : null}

      <section className="rounded-2xl border border-dashed border-slate-200 p-3 text-xs dark:border-slate-700">
        <p className="font-semibold">{t("dashboard.pkt_cal_accounts")}</p>
        {accounts.map((account) => (
          <p key={account.provider}>
            {localizeCalendarProvider(account.provider, t)}: {localizeCalendarAccountStatus(account.status, t)}
          </p>
        ))}
      </section>
      {status ? <p className="text-sm text-slate-600">{status}</p> : null}
    </div>
  );
}
