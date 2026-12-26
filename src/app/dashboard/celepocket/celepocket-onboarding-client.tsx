"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { EcosystemProductIcon } from "@/components/ecosystem/ecosystem-icons";
import { CelePocketCommandPanel } from "@/components/celepocket/celepocket-command-panel";
import { CelePocketMemoryPanel } from "@/components/celepocket/celepocket-memory-panel";
import { CelePocketProductMark } from "@/components/celepocket/celepocket-product-mark";
import { CelePocketTasksPanel } from "@/components/celepocket/celepocket-tasks-panel";
import {
  CELEPOCKET_ASSISTANCE_DEFAULT,
  CELEPOCKET_ASSISTANCE_LABELS,
  CELEPOCKET_ASSISTANCE_LEVELS,
  parseAssistanceLevel,
  type CelePocketAssistanceLevel,
} from "@/lib/celepocket/assistance-levels";

type Tab = "home" | "configure" | "trust" | "workspace" | "memory" | "tasks";

const AVATARS = [
  { id: "spark", label: "Spark" },
  { id: "orb", label: "Orb" },
  { id: "leaf", label: "Leaf" },
  { id: "wave", label: "Wave" },
] as const;

export function CelePocketOnboardingClient() {
  const [tab, setTab] = useState<Tab>("home");
  const [assistantName, setAssistantName] = useState("CelePocket");
  const [avatarId, setAvatarId] = useState<(typeof AVATARS)[number]["id"]>("spark");
  const [voicePreference, setVoicePreference] = useState("warm");
  const [voiceGender, setVoiceGender] = useState<"female" | "male" | "neutral">("female");
  const [language, setLanguage] = useState("en");
  const [personality, setPersonality] = useState("helpful");
  const [communicationStyle, setCommunicationStyle] = useState("balanced");
  const [workingHoursStart, setWorkingHoursStart] = useState("09:00");
  const [workingHoursEnd, setWorkingHoursEnd] = useState("18:00");
  const [quietHoursStart, setQuietHoursStart] = useState("22:00");
  const [quietHoursEnd, setQuietHoursEnd] = useState("07:00");
  const [timezone, setTimezone] = useState("Africa/Accra");
  const [allowMemory, setAllowMemory] = useState(false);
  const [allowProactive, setAllowProactive] = useState(false);
  const [assistanceLevel, setAssistanceLevel] = useState<CelePocketAssistanceLevel>(CELEPOCKET_ASSISTANCE_DEFAULT);
  const [shareWithCeleMe, setShareWithCeleMe] = useState(false);
  const [shareWithWallet, setShareWithWallet] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [onboarded, setOnboarded] = useState(false);

  useEffect(() => {
    void fetch("/api/v2/celepocket/profile")
      .then((r) => r.json())
      .then((d) => {
        if (!d.success || !d.data) return;
        setAssistantName(d.data.assistantName ?? "CelePocket");
        setVoicePreference(d.data.voicePreference ?? "warm");
        setVoiceGender((d.data.voiceGender as "female" | "male" | "neutral") ?? "female");
        setAvatarId((d.data.permissionsJson?.avatarId as typeof avatarId) || "spark");
        setCommunicationStyle((d.data.permissionsJson?.communicationStyle as string) || "balanced");
        setLanguage(d.data.language ?? "en");
        setPersonality(d.data.personality ?? "helpful");
        setWorkingHoursStart(d.data.workingHoursStart ?? "09:00");
        setWorkingHoursEnd(d.data.workingHoursEnd ?? "18:00");
        setQuietHoursStart(d.data.quietHoursStart ?? "22:00");
        setQuietHoursEnd(d.data.quietHoursEnd ?? "07:00");
        setTimezone(d.data.timezone ?? "Africa/Accra");
        setAllowMemory(Boolean(d.data.privacyJson?.allowMemory));
        setAllowProactive(Boolean(d.data.permissionsJson?.allowProactive));
        setAssistanceLevel(parseAssistanceLevel(d.data.permissionsJson?.assistanceLevel));
        setShareWithCeleMe(Boolean(d.data.trustJson?.shareContextWithCeleMe));
        setShareWithWallet(Boolean(d.data.trustJson?.shareContextWithWallet));
        if (d.data.onboardingCompletedAt) {
          setOnboarded(true);
          setTab("home");
          setStatus("Assistant profile loaded.");
        } else {
          setTab("home");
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
        voiceGender,
        language,
        personality,
        workingHoursStart,
        workingHoursEnd,
        quietHoursStart,
        quietHoursEnd,
        timezone,
        privacyJson: { allowMemory },
        permissionsJson: {
          allowProactive: assistanceLevel === "proactive" || assistanceLevel === "approved_automation" || allowProactive,
          toolsRequireApproval: true,
          avatarId,
          communicationStyle,
          assistanceLevel,
        },
        trustJson: {
          shareContextWithCeleMe: shareWithCeleMe,
          shareContextWithWallet: shareWithWallet,
          noAutonomousSpend: true,
          noSilentToolRuns: true,
        },
        completeOnboarding: complete,
      }),
    });
    const d = await res.json();
    setSaving(false);
    if (res.ok) {
      setStatus("Saved. Tools and spend actions stay approval-gated.");
      if (complete) {
        setOnboarded(true);
        setTab("home");
      }
    } else {
      setStatus(d.error || "Save failed");
    }
  }

  const nav = (
    <div className="flex gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900">
      {(
        [
          ["home", "Command"],
          ["workspace", "Workspace"],
          ["memory", "Memory"],
          ["tasks", "Tasks"],
          ["configure", "Identity"],
          ["trust", "Trust"],
        ] as const
      ).map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => setTab(id)}
          className={`min-h-[40px] flex-1 rounded-xl px-2 text-xs font-semibold ${
            tab === id
              ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white"
              : "text-slate-500"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <header className="rounded-3xl border border-teal-200/80 bg-gradient-to-br from-teal-50 via-white to-cyan-50 p-5 dark:border-teal-900 dark:from-teal-950/50 dark:via-slate-950 dark:to-slate-950">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-teal-200 bg-white text-teal-700 shadow-xs dark:border-teal-800 dark:bg-slate-900">
            <EcosystemProductIcon iconId="ai-spark" size={24} />
          </span>
          <div className="min-w-0 flex-1">
            <CelePocketProductMark detail="Personal intelligence · identity, memory, and tasks · preview" />
            <h1 className="truncate text-xl font-bold text-slate-900 dark:text-white">
              {onboarded ? assistantName : "Meet your assistant"}
            </h1>
          </div>
          {onboarded ? <Badge variant="secondary">Configured</Badge> : <Badge variant="outline">Setup</Badge>}
        </div>
      </header>

      {nav}

      {tab === "home" ? (
        <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          {!onboarded ? (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                CelePocket is an automated personal companion. Choose how much help you want, then continue. You can
                change this later. Payments and identity changes stay confirmation-gated.
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="assist-home">Assistance</Label>
                <select
                  id="assist-home"
                  value={assistanceLevel}
                  onChange={(e) => setAssistanceLevel(parseAssistanceLevel(e.target.value))}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  {CELEPOCKET_ASSISTANCE_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {CELEPOCKET_ASSISTANCE_LABELS[level].en}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="button" className="min-h-[44px] w-full" disabled={saving} onClick={() => void save(true)}>
                Start with these defaults
              </Button>
              <Button type="button" variant="outline" className="min-h-[44px] w-full" onClick={() => setTab("configure")}>
                Optional customization
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Hi — I’m {assistantName}
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-slate-500">Voice</p>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {voiceGender} · {voicePreference}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-slate-500">Language</p>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white">{language.toUpperCase()}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-slate-500">Working hours</p>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {workingHoursStart}–{workingHoursEnd}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-slate-500">Quiet hours</p>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {quietHoursStart}–{quietHoursEnd}
                  </p>
                </div>
              </div>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
                <li>Personality: {personality}</li>
                <li>Memory: {allowMemory ? "consented — review under Memory" : "off"}</li>
                <li>Proactive: {allowProactive ? "allowed with approval" : "off"}</li>
                <li>Timezone: {timezone}</li>
              </ul>
              <CelePocketCommandPanel />
              <p className="text-[11px] text-slate-500">
                Local commands run only after you confirm. Email, voice chat, and external calendars stay off.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button type="button" className="min-h-[44px]" onClick={() => setTab("configure")}>
                  Edit identity
                </Button>
                <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => setTab("memory")}>
                  Memory
                </Button>
                <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => setTab("tasks")}>
                  Tasks
                </Button>
                <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => setTab("trust")}>
                  Open Trust Centre
                </Button>
                <Button type="button" variant="outline" className="min-h-[44px]" asChild>
                  <Link href="/dashboard">Home</Link>
                </Button>
              </div>
            </>
          )}
        </section>
      ) : null}

      {tab === "workspace" ? (
        <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">Personal assistant workspace</p>
          <p className="text-xs text-slate-500">
            CP-1–3 operational on this preview. Calendar/email/voice remain honest placeholders.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["Conversation", "CP-6+", false, null],
                ["Daily briefing", "CP-7", false, null],
                ["Calendar", "CP-4", false, null],
                ["Tasks", "CP-3", true, "tasks"],
                ["Reminders", "CP-3", true, "tasks"],
                ["Connected accounts", "CP-5", false, null],
                ["Assistant activity", "CP-8", false, null],
                ["Memory", "CP-2", true, "memory"],
                ["Permissions", "CP-1", true, "configure"],
                ["Trust Centre", "CP-1", true, "trust"],
              ] as const
            ).map(([label, gate, open, target]) => (
              <button
                key={label}
                type="button"
                disabled={!open}
                onClick={() => {
                  if (target) setTab(target);
                }}
                className={`min-h-[72px] rounded-2xl border px-3 py-2 text-left ${
                  open
                    ? "border-teal-200 bg-teal-50/60 dark:border-teal-900 dark:bg-teal-950/30"
                    : "border-dashed border-slate-200 opacity-70 dark:border-slate-700"
                }`}
              >
                <span className="block text-sm font-semibold text-slate-900 dark:text-white">{label}</span>
                <span className="mt-1 block text-[10px] text-slate-500">
                  {open ? "Open now" : `Prepared · ${gate} — not simulated`}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {tab === "memory" ? <CelePocketMemoryPanel allowMemory={allowMemory} /> : null}

      {tab === "tasks" ? <CelePocketTasksPanel timezone={timezone} /> : null}

      {tab === "configure" ? (
        <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          <div className="space-y-1.5">
            <Label htmlFor="assistant-name">Assistant name</Label>
            <Input
              id="assistant-name"
              value={assistantName}
              onChange={(e) => setAssistantName(e.target.value)}
              className="min-h-[44px]"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Visual identity</Label>
            <div className="grid grid-cols-4 gap-2">
              {AVATARS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAvatarId(a.id)}
                  className={`min-h-[56px] rounded-2xl border text-xs font-semibold ${
                    avatarId === a.id
                      ? "border-teal-400 bg-teal-50 text-teal-900"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="voice-gender">Voice preference</Label>
              <select
                id="voice-gender"
                value={voiceGender}
                onChange={(e) => setVoiceGender(e.target.value as "female" | "male" | "neutral")}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="neutral">Neutral</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="voice">Tone</Label>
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
          <div className="space-y-1.5">
            <Label htmlFor="comm-style">Communication style</Label>
            <select
              id="comm-style"
              value={communicationStyle}
              onChange={(e) => setCommunicationStyle(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="balanced">Balanced</option>
              <option value="direct">Direct</option>
              <option value="warm">Warm</option>
              <option value="formal">Formal</option>
            </select>
          </div>
          <p className="text-[11px] text-slate-500">
            Voice preference selects intended tone/gender for a future voice runtime — it does not enable live speech synthesis yet.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="work-start">Working hours start</Label>
              <Input id="work-start" type="time" value={workingHoursStart} onChange={(e) => setWorkingHoursStart(e.target.value)} className="min-h-[44px]" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="work-end">Working hours end</Label>
              <Input id="work-end" type="time" value={workingHoursEnd} onChange={(e) => setWorkingHoursEnd(e.target.value)} className="min-h-[44px]" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quiet-start">Quiet hours start</Label>
              <Input id="quiet-start" type="time" value={quietHoursStart} onChange={(e) => setQuietHoursStart(e.target.value)} className="min-h-[44px]" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quiet-end">Quiet hours end</Label>
              <Input id="quiet-end" type="time" value={quietHoursEnd} onChange={(e) => setQuietHoursEnd(e.target.value)} className="min-h-[44px]" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="timezone">Timezone</Label>
            <Input id="timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} className="min-h-[44px]" />
          </div>
          <label className="flex min-h-[44px] items-center gap-2 text-sm">
            <input type="checkbox" checked={allowMemory} onChange={(e) => setAllowMemory(e.target.checked)} />
            Allow personal memory (inspect / edit / export / delete under Memory)
          </label>
          <div className="space-y-1.5">
            <Label htmlFor="assist-level">Assistance level</Label>
            <select
              id="assist-level"
              value={assistanceLevel}
              onChange={(e) => setAssistanceLevel(parseAssistanceLevel(e.target.value))}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {CELEPOCKET_ASSISTANCE_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {CELEPOCKET_ASSISTANCE_LABELS[level].en}
                </option>
              ))}
            </select>
          </div>
          <label className="flex min-h-[44px] items-center gap-2 text-sm">
            <input type="checkbox" checked={allowProactive} onChange={(e) => setAllowProactive(e.target.checked)} />
            Allow proactive suggestions (still requires approval)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" disabled={saving} onClick={() => void save(false)} className="min-h-[44px]">
              Save draft
            </Button>
            <Button type="button" disabled={saving} onClick={() => void save(true)} className="min-h-[44px]">
              {onboarded ? "Save & return" : "Complete onboarding"}
            </Button>
          </div>
        </section>
      ) : null}

      {tab === "trust" ? (
        <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">Trust Centre foundations</p>
          <p className="text-xs text-slate-500">
            Account-level isolation is enforced by your Celeventic user id. Cross-product context sharing is off by
            default. No silent spend or tool runs.
          </p>
          <label className="flex min-h-[44px] items-center justify-between gap-3 rounded-2xl border border-slate-200 px-3 text-sm dark:border-slate-700">
            <span>Share scheduling context with CeleMe</span>
            <input type="checkbox" checked={shareWithCeleMe} onChange={(e) => setShareWithCeleMe(e.target.checked)} />
          </label>
          <label className="flex min-h-[44px] items-center justify-between gap-3 rounded-2xl border border-slate-200 px-3 text-sm dark:border-slate-700">
            <span>Share non-balance context with CeleWallet UX</span>
            <input type="checkbox" checked={shareWithWallet} onChange={(e) => setShareWithWallet(e.target.checked)} />
          </label>
          <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
            <li>Tools require approval — always</li>
            <li>No autonomous spend — always</li>
            <li>No fabricated connected email/calendar until CP-4/5</li>
          </ul>
          <Button type="button" className="min-h-[44px] w-full" disabled={saving} onClick={() => void save(true)}>
            Save Trust Centre
          </Button>
        </section>
      ) : null}

      {status ? <p className="text-sm text-slate-600 dark:text-slate-300">{status}</p> : null}
    </div>
  );
}
