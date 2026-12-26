"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * Contextual CelePocket. The person types the reminder. The thread is not uploaded.
 * No remote model. Payments, palm, and messaging other people stay refused.
 */
export function CelePocketContextDock({
  product,
  contextLabel,
}: {
  product: string;
  contextLabel: string;
}) {
  const [instruction, setInstruction] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(confirm: boolean) {
    const text = instruction.trim();
    if (!text) return;
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/v2/celepocket/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instruction: `remind me to ${text}`,
          confirm,
          contextProduct: product,
        }),
      });
      const data = await res.json().catch(() => ({}));
      const outcome = String(data?.data?.outcome ?? data?.outcome ?? "");
      if (!res.ok) {
        setStatus(data?.error ?? "CelePocket could not run that.");
        return;
      }
      if (outcome === "preview") {
        setStatus(data?.data?.summary ?? "Confirm to save this reminder.");
        return;
      }
      if (outcome === "completed") {
        setStatus(data?.data?.summary ?? "Reminder saved.");
        setInstruction("");
        return;
      }
      if (outcome === "refused" || outcome === "blocked") {
        setStatus(data?.data?.reason ?? "CelePocket refused that action.");
        return;
      }
      setStatus("CelePocket did not invent a completed action.");
    } catch {
      setStatus("CelePocket is temporarily unavailable.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="CelePocket"
      className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950"
    >
      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">CelePocket · {contextLabel}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
        Type what to remember. Private conversations are not sent to a remote model. Payments and
        identity changes stay blocked.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Input
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="Follow up tomorrow"
          className="min-h-11 min-w-[12rem] flex-1"
          maxLength={200}
        />
        <Button type="button" variant="outline" className="min-h-11" disabled={busy || !instruction.trim()} onClick={() => void run(false)}>
          Preview
        </Button>
        <Button type="button" className="min-h-11" disabled={busy || !instruction.trim()} onClick={() => void run(true)}>
          Save reminder
        </Button>
      </div>
      {status ? <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{status}</p> : null}
    </section>
  );
}
