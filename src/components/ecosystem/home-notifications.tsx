"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import {
  EcosystemEmptyState,
  EcosystemSkeleton,
  EcosystemStatusBadge,
} from "@/components/ecosystem/ecosystem-primitives";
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

export function HomeNotificationsPanel() {
  const { t, locale } = useLocale();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/notifications?page=1&limit=5", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(t("dashboard.note_load_failed"));
        setItems([]);
        return;
      }
      setItems(
        (data.data.items ?? []).filter(
          (item: NotificationItem) => !isDeferredCallingNotification(item.title, item.message, item.type)
        )
      );
      setUnreadCount(data.data.unreadCount ?? 0);
    } catch {
      setError(t("dashboard.note_network"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    await load();
  }

  return (
    <section aria-label={t("dashboard.note_title")} className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t("dashboard.note_title")}</h2>
          {unreadCount > 0 ? (
            <EcosystemStatusBadge tone="warning">
              {t("dashboard.note_unread", { count: String(unreadCount) })}
            </EcosystemStatusBadge>
          ) : null}
        </div>
        <div className="flex items-center gap-2 text-xs">
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="min-h-[36px] font-semibold text-[#0B8A83] hover:underline"
            >
              {t("dashboard.note_mark_all")}
            </button>
          ) : null}
          <Link href="/dashboard/notifications" className="min-h-[36px] font-semibold text-slate-600 hover:underline dark:text-slate-300">
            {t("dashboard.note_view_all")}
          </Link>
        </div>
      </div>

      {loading ? <EcosystemSkeleton className="h-24 w-full" label={t("dashboard.note_loading")} /> : null}
      {error ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{error}</p>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <EcosystemEmptyState
          title={t("dashboard.note_home_empty_title")}
          description={t("dashboard.note_home_empty_body")}
          icon={<Bell className="h-6 w-6" aria-hidden="true" />}
        />
      ) : null}
      {!loading && items.length > 0 ? (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
          {items.map((n) => {
            const title = localizeCeleMeNotificationTitle(n.title, t);
            const message = localizeCeleMeNotificationMessage(n.message, t);
            const inner = (
              <>
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-700 dark:text-slate-200">{message}</p>
                <p className="mt-1 text-[10px] text-slate-700 dark:text-slate-200">
                  {new Date(n.createdAt).toLocaleString(notificationDateLocale(locale))}
                </p>
              </>
            );
            return (
              <li key={n.id} className={!n.isRead ? "bg-teal-50/40 dark:bg-teal-950/20" : undefined}>
                {n.link ? (
                  <Link href={n.link} className="block min-h-[56px] px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-900">
                    {inner}
                  </Link>
                ) : (
                  <div className="px-4 py-3">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
