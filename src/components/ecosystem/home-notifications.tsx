"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import {
  EcosystemEmptyState,
  EcosystemSkeleton,
  EcosystemStatusBadge,
} from "@/components/ecosystem/ecosystem-primitives";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export function HomeNotificationsPanel() {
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
        setError(data.error || "Unable to load notifications");
        setItems([]);
        return;
      }
      setItems(data.data.items ?? []);
      setUnreadCount(data.data.unreadCount ?? 0);
    } catch {
      setError("Network error loading notifications");
    } finally {
      setLoading(false);
    }
  }, []);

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
    <section aria-label="Recent notifications" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Notifications</h2>
          {unreadCount > 0 ? (
            <EcosystemStatusBadge tone="warning">{unreadCount} unread</EcosystemStatusBadge>
          ) : null}
        </div>
        <div className="flex items-center gap-2 text-xs">
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="min-h-[36px] font-semibold text-[#0B8A83] hover:underline"
            >
              Mark all read
            </button>
          ) : null}
          <Link href="/dashboard/notifications" className="min-h-[36px] font-semibold text-slate-600 hover:underline dark:text-slate-300">
            View all
          </Link>
        </div>
      </div>

      {loading ? <EcosystemSkeleton className="h-24 w-full" label="Loading notifications" /> : null}
      {error ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{error}</p>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <EcosystemEmptyState
          title="You're all caught up"
          description="New CeleMe messages, event updates and account alerts will appear here."
          icon={<Bell className="h-6 w-6" aria-hidden="true" />}
        />
      ) : null}
      {!loading && items.length > 0 ? (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
          {items.map((n) => {
            const inner = (
              <>
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-700 dark:text-slate-200">{n.message}</p>
                <p className="mt-1 text-[10px] text-slate-700 dark:text-slate-200">{new Date(n.createdAt).toLocaleString()}</p>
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
