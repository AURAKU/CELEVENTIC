"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CelePocketOnboardingClient() {
  const [assistantName, setAssistantName] = useState("CelePocket");
  const [voicePreference, setVoicePreference] = useState("warm");
  const [language, setLanguage] = useState("en");
  const [personality, setPersonality] = useState("helpful");
  const [allowMemory, setAllowMemory] = useState(false);
  const [allowProactive, setAllowProactive] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    void fetch("/api/v2/celepocket/profile")
      .then((r) => r.json())
      .then((d) => {
        if (!d.success || !d.data) return;
        setAssistantName(d.data.assistantName ?? "CelePocket");
        setVoicePreference(d.data.voicePreference ?? "warm");
        setLanguage(d.data.language ?? "en");
        setPersonality(d.data.personality ?? "helpful");
        setAllowMemory(Boolean(d.data.privacyJson?.allowMemory));
        setAllowProactive(Boolean(d.data.permissionsJson?.allowProactive));
        if (d.data.onboardingCompletedAt) {
          setOnboarded(true);
          setStatus("Assistant profile saved.");
        }
      })
      .catch(() => undefined);
  }, []);

  async function save(complete: boolean) {
    setSaving(true);
    setStatus(null);
    const res = await fetch("/api/v2/celepocket/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assistantName,
        voicePreference,
        language,
        personality,
        privacyJson: { allowMemory },
        permissionsJson: { allowProactive, toolsRequireApproval: true },
        completeOnboarding: complete,
      }),
    });
    const d = await res.json();
    setSaving(false);
    if (res.ok) {
      setStatus("Saved. CelePocket will not run tools without your approval.");
      if (complete) {
        setOnboarded(true);
        setEditing(false);
      }
    } else {
      setStatus(d.error || "Save failed");
    }
  }

  if (onboarded && !editing) {
    return (
      <div className="mx-auto max-w-lg space-y-5">
        <header className="rounded-3xl border border-teal-200/80 bg-gradient-to-br from-teal-50 to-white p-5 dark:border-teal-900 dark:from-teal-950/40 dark:to-slate-950">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">CelePocket</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Hi — I’m {assistantName}</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Your personal Celeventic assistant · {personality} · {language.toUpperCase()} · voice {voicePreference}
          </p>
        </header>
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 text-sm dark:border-slate-800 dark:bg-slate-950">
          <p className="font-semibold text-slate-900 dark:text-white">What I can do next</p>
          <ul className="list-disc space-y-1 pl-5 text-slate-600 dark:text-slate-300">
            <li>Keep your identity, voice and privacy preferences (saved).</li>
            <li>Memory: {allowMemory ? "allowed (inspectable later)" : "off"}.</li>
            <li>Proactive suggestions: {allowProactive ? "allowed with approval" : "off"}.</li>
            <li>Tool actions always require your explicit approval — nothing runs silently.</li>
          </ul>
          <p className="text-xs text-slate-500">
            Conversational runtime, tool execution and briefings arrive in later CP checkpoints. This home is real
            identity — not a simulated chat.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" className="min-h-[44px]" onClick={() => setEditing(true)}>
              Edit preferences
            </Button>
            <Button type="button" variant="outline" className="min-h-[44px]" asChild={false} onClick={() => {
              window.location.href = "/dashboard";
            }}>
              Back to Home
            </Button>
          </div>
          {status ? <p className="text-sm text-slate-600 dark:text-slate-300">{status}</p> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">CelePocket · CP-1</p>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Your personal assistant</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Set identity and privacy. This does not invent chat history or run autonomous actions.
        </p>
      </header>

      <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
        <div className="space-y-1.5">
          <Label htmlFor="assistant-name">Assistant name</Label>
          <Input id="assistant-name" value={assistantName} onChange={(e) => setAssistantName(e.target.value)} className="min-h-[44px]" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="voice">Voice preference</Label>
          <select
            id="voice"
            value={voicePreference}
            onChange={(e) => setVoicePreference(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="warm">Warm</option>
            <option value="calm">Calm</option>
            <option value="bright">Bright</option>
            <option value="neutral">Neutral</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="language">Language</Label>
          <Input id="language" value={language} onChange={(e) => setLanguage(e.target.value)} className="min-h-[44px]" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="personality">Personality</Label>
          <select
            id="personality"
            value={personality}
            onChange={(e) => setPersonality(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="helpful">Helpful</option>
            <option value="concise">Concise</option>
            <option value="friendly">Friendly</option>
            <option value="professional">Professional</option>
          </select>
        </div>
        <label className="flex min-h-[44px] items-center gap-2 text-sm">
          <input type="checkbox" checked={allowMemory} onChange={(e) => setAllowMemory(e.target.checked)} />
          Allow personal memory (inspectable / deletable later)
        </label>
        <label className="flex min-h-[44px] items-center gap-2 text-sm">
          <input type="checkbox" checked={allowProactive} onChange={(e) => setAllowProactive(e.target.checked)} />
          Allow proactive suggestions (still requires approval for actions)
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="outline" disabled={saving} onClick={() => void save(false)} className="min-h-[44px]">
            Save draft
          </Button>
          <Button type="button" disabled={saving} onClick={() => void save(true)} className="min-h-[44px]">
            Complete onboarding
          </Button>
        </div>
        {status ? <p className="text-sm text-slate-600 dark:text-slate-300">{status}</p> : null}
      </div>
    </div>
  );
}
