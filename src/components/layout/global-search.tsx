"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SearchIcon } from "@/components/icons/shell-icon";
import { Loader2 } from "lucide-react";
import { useLocale } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";
import { trackUsability } from "@/lib/navigation/usability-analytics";

interface SearchHit {
  id: string;
  name?: string;
  title?: string;
  subtitle?: string;
  href: string;
  type: string;
}

interface SearchGroups {
  events?: SearchHit[];
  guests?: SearchHit[];
  tickets?: SearchHit[];
  vendors?: SearchHit[];
  templates?: SearchHit[];
  messages?: SearchHit[];
  contributions?: SearchHit[];
  memories?: SearchHit[];
}

function localizeSearchHitName(
  name: string | undefined,
  t: (key: string, params?: Record<string, string>) => string
) {
  if (!name) return name;
  const voice = /^Voice message · (\d+)s$/.exec(name);
  if (voice) return t("ecosystem.messages_voice_body", { seconds: voice[1] });
  if (name === "(attachment)") return t("ecosystem.messages_attachment_body");
  return name;
}

const GROUP_LABEL_KEYS: Record<string, string> = {
  events: "dashboard.search_group_events",
  guests: "dashboard.search_group_guests",
  tickets: "dashboard.search_group_tickets",
  vendors: "dashboard.search_group_vendors",
  templates: "dashboard.search_group_templates",
  messages: "dashboard.search_group_messages",
  contributions: "dashboard.search_group_contributions",
  memories: "dashboard.search_group_memories",
};

export function GlobalSearch({ className }: { className?: string }) {
  const { t } = useLocale();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [groups, setGroups] = useState<SearchGroups>({});

  const search = useCallback(async (q: string) => {
    if (q.length < 2) {
      setGroups({});
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const d = await res.json();
      if (d.success) {
        setGroups(d.data);
        trackUsability("search_used", { feature: "global_search" });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void search(query), 280);
    return () => clearTimeout(timer);
  }, [query, search]);

  const orderedGroups = useMemo(() => {
    const order = ["events", "guests", "vendors", "templates", "tickets", "messages", "contributions", "memories"];
    return order
      .map((key) => ({ key, items: groups[key as keyof SearchGroups] ?? [] }))
      .filter((g) => g.items.length > 0);
  }, [groups]);

  const totalHits = orderedGroups.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div className={cn("relative w-full", className)}>
      <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none text-[color:var(--shell-text-muted)]" />
      <input
        type="search"
        data-global-search=""
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder={t("dashboard.search_placeholder")}
        aria-label={t("dashboard.search_placeholder")}
        className="shell-field w-full min-h-11 h-11 pl-10 pr-3 sm:pr-4 rounded-full border text-sm transition-all max-[420px]:placeholder:text-transparent"
      />
      {open && query.length >= 2 && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden />
          <div
            className="shell-panel absolute left-0 right-0 top-full mt-1 z-50 rounded-xl border shadow-xl max-h-80 overflow-y-auto"
            role="listbox"
          >
            {loading ? (
              <p className="flex items-center gap-2 px-4 py-3 text-sm text-[color:var(--shell-text-muted)]">
                <Loader2 className="h-4 w-4 animate-spin" /> {t("dashboard.searching")}
              </p>
            ) : totalHits === 0 ? (
              <p className="px-4 py-3 text-sm text-[color:var(--shell-text-muted)]">{t("dashboard.search_no_results")}</p>
            ) : (
              orderedGroups.map((group) => (
                <div key={group.key}>
                  <p className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-[color:var(--shell-text-muted)] bg-[var(--shell-muted)] border-b border-[color:var(--shell-border)]">
                    {t(GROUP_LABEL_KEYS[group.key] ?? "dashboard.search_group_messages")},{" "}
                    {t(
                      group.items.length === 1
                        ? "dashboard.search_result_one"
                        : "dashboard.search_result_many",
                      { count: String(group.items.length) }
                    )}
                  </p>
                  {group.items.map((hit) => (
                    <Link
                      key={`${hit.type}-${hit.id}`}
                      href={hit.href}
                      onClick={() => {
                        setOpen(false);
                        setQuery("");
                      }}
                      className="shell-menu-item block px-4 py-2.5 border-b border-[color:var(--shell-border)] last:border-0"
                      role="option"
                    >
                      <p className="text-sm font-medium truncate">{localizeSearchHitName(hit.name, t) ?? hit.title}</p>
                      {hit.subtitle && <p className="text-xs text-[color:var(--shell-text-muted)] truncate">{hit.subtitle}</p>}
                    </Link>
                  ))}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
