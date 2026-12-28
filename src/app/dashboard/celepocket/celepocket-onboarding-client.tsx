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
import { useLocale } from "@/components/i18n/locale-provider";

type Tab = "home" | "configure" | "trust" | "workspace" | "memory" | "tasks";

const AVATARS = [
  { id: "spark", label: "Spark" },
  { id: "orb", label: "Orb" },
  { id: "leaf", label: "Leaf" },
  { id: "wave", label: "Wave" },
] as const;

export function CelePocketOnboardingClient() {
  const { t } = useLocale();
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
        setShareWithCeleMe(Boolean(d.data.trustJson?.shareContextWithCeleMe));
        setShareWithWallet(Boolean(d.data.trustJson?.shareContextWithWallet));
        if (d.data.onboardingCompletedAt) {
          setOnboarded(true);
          setTab("home");
          setStatus(t("pocket.profile_loaded"));
        } else {
          setTab("configure");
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
          allowProactive,
          toolsRequireApproval: true,
          avatarId,
          communicationStyle,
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
      setStatus(t("pocket.saved"));
      if (complete) {
        setOnboarded(true);
        setTab("home");
      }
    } else {
      setStatus(d.error || t("pocket.save_failed"));
    }
  }

  const nav = (
    <div className="flex gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900">
      {(
        [
          ["home", t("pocket.tab_command")],
          ["workspace", t("pocket.tab_workspace")],
          ["memory", t("pocket.tab_memory")],
          ["tasks", t("pocket.tab_tasks")],
          ["configure", t("pocket.tab_identity")],
          ["trust", t("pocket.tab_trust")],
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
            <CelePocketProductMark detail={t("pocket.mark_detail")} />
            <h1 className="truncate text-xl font-bold text-slate-900 dark:text-white">
              {onboarded ? assistantName : t("pocket.meet")}
            </h1>
          </div>
          {onboarded ? <Badge variant="secondary">{t("pocket.configured")}</Badge> : <Badge variant="outline">{t("pocket.setup")}</Badge>}
        </div>
      </header>

      {nav}

      {tab === "home" ? (
        <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          {!onboarded ? (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t("pocket.setup_lede")}
              </p>
              <Button type="button" className="min-h-[44px] w-full" onClick={() => setTab("configure")}>
                {t("pocket.start")}
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t("pocket.hi", { name: assistantName })}
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-slate-500">{t("pocket.voice")}</p>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {voiceGender} · {voicePreference}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-slate-500">{t("pocket.language")}</p>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white">{language.toUpperCase()}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-slate-500">{t("pocket.working_hours")}</p>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {workingHoursStart}–{workingHoursEnd}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-slate-500">{t("pocket.quiet_hours")}</p>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {quietHoursStart}–{quietHoursEnd}
                  </p>
                </div>
              </div>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
                <li>{t("pocket.personality_value", { value: personality })}</li>
                <li>{t("pocket.memory_value", { value: allowMemory ? t("pocket.memory_on") : t("pocket.off") })}</li>
                <li>{t("pocket.proactive_value", { value: allowProactive ? t("pocket.proactive_on") : t("pocket.off") })}</li>
                <li>{t("pocket.timezone_value", { value: timezone })}</li>
              </ul>
              <CelePocketCommandPanel />
              <p className="text-[11px] text-slate-500">
                {t("pocket.local_only")}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button type="button" className="min-h-[44px]" onClick={() => setTab("configure")}>
                  {t("pocket.edit_identity")}
                </Button>
                <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => setTab("memory")}>
                  {t("pocket.tab_memory")}
                </Button>
                <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => setTab("tasks")}>
                  {t("pocket.tab_tasks")}
                </Button>
                <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => setTab("trust")}>
                  {t("pocket.open_trust")}
                </Button>
                <Button type="button" variant="outline" className="min-h-[44px]" asChild>
                  <Link href="/dashboard">{t("pocket.home")}</Link>
                </Button>
              </div>
            </>
          )}
        </section>
      ) : null}

      {tab === "workspace" ? (
        <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">{t("pocket.workspace_title")}</p>
          <p className="text-xs text-slate-500">
            {t("pocket.workspace_lede")}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                [t("pocket.ws_conversation"), "CP-6+", false, null],
                [t("pocket.ws_briefing"), "CP-7", false, null],
                [t("pocket.ws_calendar"), "CP-4", false, null],
                [t("pocket.tab_tasks"), "CP-3", true, "tasks"],
                [t("pocket.ws_reminders"), "CP-3", true, "tasks"],
                [t("pocket.ws_accounts"), "CP-5", false, null],
                [t("pocket.ws_activity"), "CP-8", false, null],
                [t("pocket.tab_memory"), "CP-2", true, "memory"],
                [t("pocket.ws_permissions"), "CP-1", true, "configure"],
                [t("pocket.ws_trust"), "CP-1", true, "trust"],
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
                  {open ? t("pocket.open_now") : t("pocket.prepared", { gate })}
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
            <Label htmlFor="assistant-name">{t("pocket.assistant_name")}</Label>
            <Input
              id="assistant-name"
              value={assistantName}
              onChange={(e) => setAssistantName(e.target.value)}
              className="min-h-[44px]"
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("pocket.visual_identity")}</Label>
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
                  {t(`pocket.avatar_${a.id}`)}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="voice-gender">{t("pocket.voice_preference")}</Label>
              <select
                id="voice-gender"
                value={voiceGender}
                onChange={(e) => setVoiceGender(e.target.value as "female" | "male" | "neutral")}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="female">{t("pocket.voice_female")}</option>
                <option value="male">{t("pocket.voice_male")}</option>
                <option value="neutral">{t("pocket.voice_neutral")}</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="voice">{t("pocket.tone")}</Label>
              <select
                id="voice"
                value={voicePreference}
                onChange={(e) => setVoicePreference(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="warm">{t("pocket.tone_warm")}</option>
                <option value="calm">{t("pocket.tone_calm")}</option>
                <option value="bright">{t("pocket.tone_bright")}</option>
                <option value="neutral">{t("pocket.voice_neutral")}</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="language">{t("pocket.language")}</Label>
            <Input id="language" value={language} onChange={(e) => setLanguage(e.target.value)} className="min-h-[44px]" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="personality">{t("pocket.personality")}</Label>
            <select
              id="personality"
              value={personality}
              onChange={(e) => setPersonality(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="helpful">{t("pocket.personality_helpful")}</option>
              <option value="concise">{t("pocket.personality_concise")}</option>
              <option value="friendly">{t("pocket.personality_friendly")}</option>
              <option value="professional">{t("pocket.personality_professional")}</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="comm-style">{t("pocket.comm_style")}</Label>
            <select
              id="comm-style"
              value={communicationStyle}
              onChange={(e) => setCommunicationStyle(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="balanced">{t("pocket.style_balanced")}</option>
              <option value="direct">{t("pocket.style_direct")}</option>
              <option value="warm">{t("pocket.tone_warm")}</option>
              <option value="formal">{t("pocket.style_formal")}</option>
            </select>
          </div>
          <p className="text-[11px] text-slate-500">
            {t("pocket.voice_honesty")}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="work-start">{t("pocket.work_start")}</Label>
              <Input id="work-start" type="time" value={workingHoursStart} onChange={(e) => setWorkingHoursStart(e.target.value)} className="min-h-[44px]" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="work-end">{t("pocket.work_end")}</Label>
              <Input id="work-end" type="time" value={workingHoursEnd} onChange={(e) => setWorkingHoursEnd(e.target.value)} className="min-h-[44px]" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quiet-start">{t("pocket.quiet_start")}</Label>
              <Input id="quiet-start" type="time" value={quietHoursStart} onChange={(e) => setQuietHoursStart(e.target.value)} className="min-h-[44px]" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quiet-end">{t("pocket.quiet_end")}</Label>
              <Input id="quiet-end" type="time" value={quietHoursEnd} onChange={(e) => setQuietHoursEnd(e.target.value)} className="min-h-[44px]" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="timezone">{t("pocket.timezone")}</Label>
            <Input id="timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} className="min-h-[44px]" />
          </div>
          <label className="flex min-h-[44px] items-center gap-2 text-sm">
            <input type="checkbox" checked={allowMemory} onChange={(e) => setAllowMemory(e.target.checked)} />
            {t("pocket.allow_memory")}
          </label>
          <label className="flex min-h-[44px] items-center gap-2 text-sm">
            <input type="checkbox" checked={allowProactive} onChange={(e) => setAllowProactive(e.target.checked)} />
            {t("pocket.allow_proactive")}
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" disabled={saving} onClick={() => void save(false)} className="min-h-[44px]">
              {t("pocket.save_draft")}
            </Button>
            <Button type="button" disabled={saving} onClick={() => void save(true)} className="min-h-[44px]">
              {onboarded ? t("pocket.save_return") : t("pocket.complete")}
            </Button>
          </div>
        </section>
      ) : null}

      {tab === "trust" ? (
        <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">{t("pocket.trust_title")}</p>
          <p className="text-xs text-slate-500">
            {t("pocket.trust_lede")}
          </p>
          <label className="flex min-h-[44px] items-center justify-between gap-3 rounded-2xl border border-slate-200 px-3 text-sm dark:border-slate-700">
            <span>{t("pocket.share_celeme")}</span>
            <input type="checkbox" checked={shareWithCeleMe} onChange={(e) => setShareWithCeleMe(e.target.checked)} />
          </label>
          <label className="flex min-h-[44px] items-center justify-between gap-3 rounded-2xl border border-slate-200 px-3 text-sm dark:border-slate-700">
            <span>{t("pocket.share_wallet")}</span>
            <input type="checkbox" checked={shareWithWallet} onChange={(e) => setShareWithWallet(e.target.checked)} />
          </label>
          <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
            <li>{t("pocket.trust_tools")}</li>
            <li>{t("pocket.trust_spend")}</li>
            <li>{t("pocket.trust_accounts")}</li>
          </ul>
          <Button type="button" className="min-h-[44px] w-full" disabled={saving} onClick={() => void save(true)}>
            {t("pocket.save_trust")}
          </Button>
        </section>
      ) : null}

      {status ? <p className="text-sm text-slate-600 dark:text-slate-300">{status}</p> : null}
    </div>
  );
}
