"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type MemoryItem = {
  id: string;
  kind: string;
  source: string;
  title: string | null;
  contentPreview: string;
  content?: string;
  sensitivity: string;
  allowModelTrain: boolean;
  createdAt: string;
};

export function CelePocketMemoryPanel({ allowMemory }: { allowMemory: boolean }) {
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [content, setContent] = useState("");
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<"EXPLICIT" | "PREFERENCE">("EXPLICIT");
  const [sensitive, setSensitive] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    const res = await fetch(`/api/v2/celepocket/memory?page=${page}&pageSize=30`);
    const d = await res.json();
    if (!res.ok || !d.success) return;
    setItems(d.data.items ?? []);
    setTotal(Number(d.data.total ?? 0));
    setPages(Number(d.data.pages ?? 1));
    const returned = Number(d.data.page ?? page);
    setPage((current) => (current === returned ? current : returned));
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addMemory() {
    if (!content.trim()) return;
    setBusy(true);
    setStatus(null);
    const res = await fetch("/api/v2/celepocket/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        content,
        title: title || undefined,
        source: "USER_ENTRY",
        sensitivity: sensitive ? "SENSITIVE" : "NORMAL",
        allowModelTrain: false,
      }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) {
      setStatus(d.error || "Could not save memory");
      return;
    }
    setContent("");
    setTitle("");
    setStatus("Memory saved — inspectable and deletable anytime.");
    await load();
  }

  async function remove(id: string) {
    setBusy(true);
    const res = await fetch(`/api/v2/celepocket/memory/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) {
      const d = await res.json();
      setStatus(d.error || "Delete failed");
      return;
    }
    await load();
  }

  async function exportMemories() {
    const res = await fetch("/api/v2/celepocket/memory/export");
    const d = await res.json();
    if (!res.ok) {
      setStatus(d.error || "Export failed");
      return;
    }
    const blob = new Blob([JSON.stringify(d.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `celepocket-memory-export-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus("Export downloaded. Model training remains off by default.");
  }

  async function disableAndPurge(purge: boolean) {
    setBusy(true);
    const res = await fetch("/api/v2/celepocket/memory/disable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purge }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) {
      setStatus(d.error || "Disable failed");
      return;
    }
    setStatus(purge ? `Memory disabled and ${d.data.purged} entries purged.` : "Memory disabled.");
    await load();
  }

  return (
    <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
      <p className="text-sm font-semibold text-slate-900 dark:text-white">Personal memory (CP-2)</p>
      <p className="text-xs text-slate-500">
        Explicit and preference memories you approve. Learned/inferred entries require provenance.
        No model training without a separate per-memory opt-in. Tenant-isolated to your account.
      </p>
      {!allowMemory ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          Memory consent is off. Enable “Allow personal memory” under Identity, then return here.
        </p>
      ) : (
        <div className="space-y-2">
          <div className="space-y-1.5">
            <Label htmlFor="mem-title">Title (optional)</Label>
            <Input id="mem-title" value={title} onChange={(e) => setTitle(e.target.value)} className="min-h-[44px]" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mem-content">Memory</Label>
            <textarea
              id="mem-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              placeholder="Something you want CelePocket to remember…"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as "EXPLICIT" | "PREFERENCE")}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="EXPLICIT">Explicit</option>
              <option value="PREFERENCE">Preference</option>
            </select>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={sensitive} onChange={(e) => setSensitive(e.target.checked)} />
              Mark sensitive
            </label>
          </div>
          <Button type="button" className="min-h-[44px] w-full" disabled={busy} onClick={() => void addMemory()}>
            Save memory
          </Button>
        </div>
      )}

      <ul className="max-h-64 space-y-2 overflow-y-auto">
        {total === 0 ? (
          <li className="text-xs text-slate-500">No memories yet.</li>
        ) : items.length === 0 ? (
          <li className="text-xs text-slate-500">No memories on this page.</li>
        ) : (
          items.map((m) => (
            <li
              key={m.id}
              className="rounded-2xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {m.title || m.kind} · {m.source}
                  </p>
                  <p className="mt-1 break-words text-sm text-slate-700 dark:text-slate-300">
                    {m.contentPreview}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {m.sensitivity}
                    {m.allowModelTrain ? " · train opt-in" : " · no training"} ·{" "}
                    {new Date(m.createdAt).toLocaleString()}
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void remove(m.id)}>
                  Delete
                </Button>
              </div>
            </li>
          ))
        )}
      </ul>
      {pages > 1 ? (
        <p className="flex items-center gap-3 text-xs text-slate-500">
          <span>
            Page {page} of {pages}
          </span>
          <button
            type="button"
            className="font-semibold text-[#0B8A83] disabled:opacity-40"
            disabled={page <= 1 || busy}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            Previous
          </button>
          <button
            type="button"
            className="font-semibold text-[#0B8A83] disabled:opacity-40"
            disabled={page >= pages || busy}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
          </button>
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="outline" className="min-h-[44px]" disabled={busy} onClick={() => void exportMemories()}>
          Export JSON
        </Button>
        <Button type="button" variant="outline" className="min-h-[44px]" disabled={busy} onClick={() => void disableAndPurge(false)}>
          Disable memory
        </Button>
        <Button type="button" variant="destructive" className="min-h-[44px]" disabled={busy} onClick={() => void disableAndPurge(true)}>
          Disable & purge
        </Button>
      </div>
      {status ? <p className="text-sm text-slate-600 dark:text-slate-300">{status}</p> : null}
    </section>
  );
}
