"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PaginationBar } from "@/components/ui/pagination";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  isDeferredCallingNotification,
  localizeCeleMeNotificationMessage,
  localizeCeleMeNotificationTitle,
  notificationDateLocale,
} from "@/lib/celeme/notification-copy";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type?: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const { t, locale } = useLocale();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/notifications?page=${page}&limit=20`, { cache: "no-store" });
    const data = await res.json();
    if (data.success) {
      setItems(
        (data.data.items ?? []).filter(
          (item: NotificationItem) => !isDeferredCallingNotification(item.title, item.message, item.type)
        )
      );
      setPages(data.data.pages ?? 1);
      setTotal(data.data.total ?? 0);
    }
    setLoading(false);
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">{t("dashboard.note_kicker")}</p>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t("dashboard.note_title")}</h1>
        </div>
        <Button
          type="button"
          variant="outline"
          className="min-h-[44px]"
          onClick={() =>
            void fetch("/api/notifications", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ markAll: true }),
            }).then(() => load())
          }
        >
          {t("dashboard.note_mark_all")}
        </Button>
      </header>

      {loading ? <p className="text-sm text-slate-500">{t("dashboard.note_loading")}</p> : null}
      {!loading && items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
          {t("dashboard.note_empty")}
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
          {items.map((n) => (
            <li key={n.id} className={!n.isRead ? "bg-teal-50/40 dark:bg-teal-950/20" : undefined}>
              {n.link ? (
                <Link href={n.link} className="block px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-900">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{localizeCeleMeNotificationTitle(n.title, t)}</p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{localizeCeleMeNotificationMessage(n.message, t)}</p>
                  <p className="mt-1 text-[10px] text-slate-400">{new Date(n.createdAt).toLocaleString(notificationDateLocale(locale))}</p>
                </Link>
              ) : (
                <div className="px-4 py-3">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{localizeCeleMeNotificationTitle(n.title, t)}</p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{localizeCeleMeNotificationMessage(n.message, t)}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {pages > 1 ? (
        <PaginationBar page={page} pages={pages} total={total} limit={20} onPageChange={setPage} />
      ) : null}
    </div>
  );
}
