"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type TaskItem = {
  id: string;
  title: string;
  notes: string | null;
  priority: string;
  status: string;
  dueAt: string | null;
  timezone: string;
  planningHorizon: string | null;
  completedAt: string | null;
};

export function CelePocketTasksPanel({ timezone }: { timezone: string }) {
  const [items, setItems] = useState<TaskItem[]>([]);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [priority, setPriority] = useState<"LOW" | "NORMAL" | "HIGH" | "URGENT">("NORMAL");
  const [horizon, setHorizon] = useState<"DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY" | "">("DAILY");
  const [dueLocal, setDueLocal] = useState("");
  const [remindLocal, setRemindLocal] = useState("");
  const [recurWeekly, setRecurWeekly] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    const res = await fetch(`/api/v2/celepocket/tasks?page=${page}&pageSize=40`);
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

  async function addTask() {
    if (!title.trim()) return;
    setBusy(true);
    setStatus(null);
    const idempotencyKey = `ui-${Date.now()}-${title.slice(0, 24)}`;
    const res = await fetch("/api/v2/celepocket/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        notes: notes || undefined,
        priority,
        timezone,
        planningHorizon: horizon || null,
        dueAt: dueLocal ? new Date(dueLocal).toISOString() : null,
        remindAt: remindLocal ? new Date(remindLocal).toISOString() : null,
        recurrenceJson: recurWeekly
          ? JSON.stringify({ frequency: "WEEKLY", interval: 1 })
          : null,
        idempotencyKey,
      }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) {
      setStatus(d.error || "Could not create task");
      return;
    }
    setTitle("");
    setNotes("");
    setDueLocal("");
    setRemindLocal("");
    setRecurWeekly(false);
    setStatus(
      dueLocal || remindLocal
        ? "Task saved on your local calendar. Google and Microsoft stay disconnected."
        : "Task saved. Add a due time to place it on your local calendar."
    );
    await load();
  }

  async function setTaskStatus(id: string, next: "DONE" | "OPEN" | "CANCELLED") {
    setBusy(true);
    const res = await fetch(`/api/v2/celepocket/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    setBusy(false);
    if (!res.ok) {
      const d = await res.json();
      setStatus(d.error || "Update failed");
      return;
    }
    await load();
  }

  async function remove(id: string) {
    setBusy(true);
    await fetch(`/api/v2/celepocket/tasks/${id}`, { method: "DELETE" });
    setBusy(false);
    await load();
  }

  return (
    <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
      <p className="text-sm font-semibold text-slate-900 dark:text-white">Tasks & planning (CP-3)</p>
      <p className="text-xs text-slate-500">
        Personal tasks with priorities, deadlines, and planning horizons. Quiet hours from your identity
        profile still apply to future notifications. No fabricated autonomous completion.
      </p>
      <div className="space-y-2">
        <div className="space-y-1.5">
          <Label htmlFor="task-title">Task</Label>
          <Input id="task-title" value={title} onChange={(e) => setTitle(e.target.value)} className="min-h-[44px]" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="task-notes">Notes</Label>
          <Input id="task-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-[44px]" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as typeof priority)}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="LOW">Low</option>
            <option value="NORMAL">Normal</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>
          <select
            value={horizon}
            onChange={(e) => setHorizon(e.target.value as typeof horizon)}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="DAILY">Daily</option>
            <option value="WEEKLY">Weekly</option>
            <option value="MONTHLY">Monthly</option>
            <option value="YEARLY">Yearly</option>
            <option value="">No horizon</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="task-due">Due ({timezone})</Label>
          <Input
            id="task-due"
            type="datetime-local"
            value={dueLocal}
            onChange={(e) => setDueLocal(e.target.value)}
            className="min-h-[44px]"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="task-remind">Reminder ({timezone})</Label>
          <Input
            id="task-remind"
            type="datetime-local"
            value={remindLocal}
            onChange={(e) => setRemindLocal(e.target.value)}
            className="min-h-[44px]"
          />
        </div>
        <label className="flex min-h-[40px] items-center gap-2 text-sm">
          <input type="checkbox" checked={recurWeekly} onChange={(e) => setRecurWeekly(e.target.checked)} />
          Repeat weekly (durable schedule)
        </label>
        <Button type="button" className="min-h-[44px] w-full" disabled={busy} onClick={() => void addTask()}>
          Add task
        </Button>
      </div>

      <ul className="max-h-72 space-y-2 overflow-y-auto">
        {total === 0 ? (
          <li className="text-xs text-slate-500">No tasks yet.</li>
        ) : items.length === 0 ? (
          <li className="text-xs text-slate-500">No tasks on this page.</li>
        ) : (
          items.map((t) => (
            <li
              key={t.id}
              className="rounded-2xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{t.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {t.status} · {t.priority}
                {t.planningHorizon ? ` · ${t.planningHorizon}` : ""}
                {t.dueAt ? ` · due ${new Date(t.dueAt).toLocaleString()}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {t.status !== "DONE" ? (
                  <Button type="button" size="sm" disabled={busy} onClick={() => void setTaskStatus(t.id, "DONE")}>
                    Complete
                  </Button>
                ) : (
                  <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void setTaskStatus(t.id, "OPEN")}>
                    Reopen
                  </Button>
                )}
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void remove(t.id)}>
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
      {status ? <p className="text-sm text-slate-600 dark:text-slate-300">{status}</p> : null}
    </section>
  );
}
