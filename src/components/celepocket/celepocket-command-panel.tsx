"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CelePocketVoiceCapture, speakCelePocketReply } from "@/components/celepocket/celepocket-voice-capture";

type DueItem = { id: string; title: string; dueAt: string | null };

type CommandPayload = {
  outcome?: string;
  summary?: string;
  reason?: string;
  wrote?: boolean;
  items?: DueItem[];
  remoteModelRan?: boolean;
  voiceModelRan?: boolean;
  providers?: { GOOGLE?: string; MICROSOFT?: string };
};

export function CelePocketCommandPanel() {
  const [instruction, setInstruction] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [items, setItems] = useState<DueItem[]>([]);
  const [speakReply, setSpeakReply] = useState(false);

  async function run() {
    const text = instruction.trim();
    if (!text) return;
    setBusy(true);
    setMessage(null);
    setItems([]);
    try {
      const res = await fetch("/api/v2/celepocket/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction: text, confirm }),
      });
      const body = (await res.json()) as { error?: string; data?: CommandPayload };
      const data = body.data;
      const text = data?.summary || data?.reason || body.error || "No result";
      setMessage(text);
      setItems(Array.isArray(data?.items) ? data.items : []);
      if (speakReply && text) speakCelePocketReply(text, "en");
    } catch {
      setMessage("The local command could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
      <div className="space-y-1.5">
        <Label htmlFor="local-command">Local command</Label>
        <textarea
          id="local-command"
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
          maxLength={500}
          rows={3}
          placeholder='create task Call Ama due 2026-12-11'
          className="min-h-[88px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
        <CelePocketVoiceCapture language="en" onTranscript={setInstruction} />
      </div>
      <p className="text-[11px] text-slate-500">
        One action: create a task, complete a task you own, save a memory you type, or list what is
        due. Nothing is saved until you confirm. Payments, messages, and biometrics are refused.
        Google and Microsoft stay disconnected. No voice model and no remote model runs.
      </p>
      <label className="flex min-h-[44px] items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={confirm}
          onChange={(event) => setConfirm(event.target.checked)}
        />
        Confirm and save this action
      </label>
      <label className="flex min-h-[44px] items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={speakReply}
          onChange={(event) => setSpeakReply(event.target.checked)}
        />
        Speak the reply on this device
      </label>
      <Button type="button" className="min-h-[44px] w-full" disabled={busy || !instruction.trim()} onClick={() => void run()}>
        {busy ? "Running…" : confirm ? "Confirm and run" : "Preview"}
      </Button>
      {message ? <p className="text-sm text-slate-700 dark:text-slate-200">{message}</p> : null}
      {items.length > 0 ? (
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-200">
          {items.map((item) => (
            <li key={item.id}>
              {item.title}
              {item.dueAt ? ` · due ${item.dueAt}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
