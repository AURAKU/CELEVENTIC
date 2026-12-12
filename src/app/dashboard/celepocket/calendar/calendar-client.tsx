"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Item = {
  id: string;
  title: string;
  kind: string;
  startsAt: string;
  endsAt: string;
  location: string | null;
};

export function CalendarClient() {
  const [view, setView] = useState<"day" | "week" | "month" | "year">("week");
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Array<{ provider: string; status: string }>>([]);
  const [busy, setBusy] = useState(false);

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
      setStatus(d.error || "Failed");
      return;
    }
    setStatus(
      d.data.conflictCount
        ? `Created with ${d.data.conflictCount} conflict(s)`
        : "Created"
    );
    setTitle("");
    await load();
  }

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
            {v}
          </Button>
        ))}
      </div>

      <section className="space-y-2 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <Label>New appointment title</Label>
        <Input className="min-h-[44px]" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Button
          className="min-h-[44px] w-full"
          disabled={busy || title.trim().length < 1}
          onClick={() => void create()}
        >
          Add (next hour)
        </Button>
      </section>

      <ul className="space-y-2">
        {total === 0 ? (
          <li className="text-sm text-slate-500">No events in this {view} view.</li>
        ) : items.length === 0 ? (
          <li className="text-sm text-slate-500">No events on this page.</li>
        ) : (
          items.map((i) => (
            <li key={i.id} className="rounded-2xl border border-slate-200 p-3 text-sm dark:border-slate-800">
              <p className="font-semibold">{i.title}</p>
              <p className="text-xs text-slate-500">
                {i.kind} · {new Date(i.startsAt).toLocaleString()} –{" "}
                {new Date(i.endsAt).toLocaleTimeString()}
              </p>
            </li>
          ))
        )}
      </ul>
      {pages > 1 ? (
        <p className="flex items-center gap-3 text-sm text-slate-600">
          <span>
            Page {page} of {pages}
          </span>
          <button
            type="button"
            className="font-semibold text-[#0B8A83] disabled:opacity-40"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            Previous
          </button>
          <button
            type="button"
            className="font-semibold text-[#0B8A83] disabled:opacity-40"
            disabled={page >= pages}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
          </button>
        </p>
      ) : null}

      <section className="rounded-2xl border border-dashed border-slate-200 p-3 text-xs dark:border-slate-700">
        <p className="font-semibold">Provider accounts</p>
        {accounts.map((a) => (
          <p key={a.provider}>
            {a.provider}: {a.status}
          </p>
        ))}
      </section>
      {status ? <p className="text-sm text-slate-600">{status}</p> : null}
    </div>
  );
}
