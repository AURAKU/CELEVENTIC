"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CELEPOCKET_AUTONOMY_LABELS,
  CELEPOCKET_AUTONOMY_MODES,
  CELEPOCKET_PREFERENCE_DEFAULTS,
  CELEPOCKET_PRIMARY_ROLES,
  CELEPOCKET_ROLE_LABELS,
  EXTERNAL_TOOL_REFUSAL_REASON,
  type CelePocketAutonomyMode,
  type CelePocketPrimaryRole,
} from "@/lib/celepocket/autonomy-contract";
import { celepocketCopy } from "@/lib/ecosystem/celepocket-identity";

type PreferenceForm = {
  displayName: string;
  primaryRole: CelePocketPrimaryRole;
  communicationStyle: string;
  autonomy: CelePocketAutonomyMode;
  memoryEnabled: boolean;
  notificationsEnabled: boolean;
  stored: boolean;
};

type RefusalState = {
  status: "refused";
  executed: false;
  reason: string;
  toolName: string | null;
};

const controlClass =
  "min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900";

function emptyForm(): PreferenceForm {
  return { ...CELEPOCKET_PREFERENCE_DEFAULTS, stored: false };
}

function standingRefusal(): RefusalState {
  return {
    status: "refused",
    executed: false,
    reason: EXTERNAL_TOOL_REFUSAL_REASON,
    toolName: null,
  };
}

export function CelePocketAutonomyCentre() {
  const { locale } = useLocale();
  const [form, setForm] = useState<PreferenceForm>(emptyForm);
  const [refusal, setRefusal] = useState<RefusalState>(standingRefusal);
  const [toolName, setToolName] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [attempting, setAttempting] = useState(false);

  useEffect(() => {
    void fetch("/api/v2/celepocket/preferences")
      .then((response) => response.json())
      .then((payload: { success?: boolean; data?: PreferenceForm; refusal?: RefusalState }) => {
        if (!payload.success || !payload.data) return;
        setForm({
          displayName: payload.data.displayName || CELEPOCKET_PREFERENCE_DEFAULTS.displayName,
          primaryRole: payload.data.primaryRole || CELEPOCKET_PREFERENCE_DEFAULTS.primaryRole,
          communicationStyle: payload.data.communicationStyle ?? "",
          autonomy: payload.data.autonomy || CELEPOCKET_PREFERENCE_DEFAULTS.autonomy,
          memoryEnabled: payload.data.memoryEnabled !== false,
          notificationsEnabled: payload.data.notificationsEnabled === true,
          stored: payload.data.stored === true,
        });
        if (payload.refusal?.status === "refused" && payload.refusal.executed === false) {
          setRefusal({
            status: "refused",
            executed: false,
            reason: payload.refusal.reason || EXTERNAL_TOOL_REFUSAL_REASON,
            toolName: payload.refusal.toolName ?? null,
          });
        }
      })
      .catch(() => {
        setStatus("Preferences could not be loaded. No external action ran.");
      });
  }, []);

  async function savePreferences(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const response = await fetch("/api/v2/celepocket/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: form.displayName,
          primaryRole: form.primaryRole,
          communicationStyle: form.communicationStyle,
          autonomy: form.autonomy,
          memoryEnabled: form.memoryEnabled,
          notificationsEnabled: form.notificationsEnabled,
        }),
      });
      const payload = (await response.json()) as { error?: string; data?: PreferenceForm };
      if (!response.ok || !payload.data) {
        setStatus(payload.error || "Preferences could not be saved. No external action ran.");
        return;
      }
      setForm((current) => ({ ...current, ...payload.data, stored: true }));
      setStatus("Preferences saved on this account. No external action ran.");
    } catch {
      setStatus("Preferences could not be saved. No external action ran.");
    } finally {
      setSaving(false);
    }
  }

  async function attemptTool(event: FormEvent) {
    event.preventDefault();
    setAttempting(true);
    setStatus(null);
    try {
      const response = await fetch("/api/v2/celepocket/autonomy/attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toolName }),
      });
      const payload = (await response.json()) as {
        status?: string;
        executed?: boolean;
        reason?: string;
        toolName?: string;
        error?: string;
      };
      setRefusal({
        status: "refused",
        executed: false,
        reason:
          payload.status === "refused" && payload.executed === false
            ? payload.reason || EXTERNAL_TOOL_REFUSAL_REASON
            : EXTERNAL_TOOL_REFUSAL_REASON,
        toolName: payload.status === "refused" ? payload.toolName ?? toolName.trim() : null,
      });
      setStatus(payload.error || "No external action ran.");
    } catch {
      setRefusal(standingRefusal());
      setStatus("No external action ran.");
    } finally {
      setAttempting(false);
    }
  }

  return (
    <section
      aria-labelledby="celepocket-autonomy-heading"
      className="mx-auto max-w-lg space-y-4 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
    >
      <div className="space-y-2">
        <h2 id="celepocket-autonomy-heading" className="text-base font-bold text-slate-900 dark:text-white">
          Autonomy Centre
        </h2>
        <p className="text-sm text-slate-700 dark:text-slate-200">{celepocketCopy("noEventRequired", locale)}</p>
        <p className="text-sm font-semibold text-slate-900 dark:text-white">
          {celepocketCopy("noExternalAction", locale)}
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-300">{EXTERNAL_TOOL_REFUSAL_REASON}</p>
      </div>

      <form className="space-y-3" onSubmit={(event) => void savePreferences(event)}>
        <p className="text-sm font-semibold text-slate-900 dark:text-white">Personal preferences</p>
        <p className="text-xs text-slate-500">
          {form.stored ? "Saved on this account." : "Defaults until you save. An event is not required."}
        </p>
        <div className="space-y-1.5">
          <Label htmlFor="preference-display-name">Agent name</Label>
          <Input
            id="preference-display-name"
            value={form.displayName}
            maxLength={40}
            onChange={(event) => setForm((current) => ({ ...current, displayName: event.target.value }))}
            className="min-h-[44px]"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="preference-role">Primary role</Label>
          <select
            id="preference-role"
            value={form.primaryRole}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                primaryRole: event.target.value as CelePocketPrimaryRole,
              }))
            }
            className={controlClass}
          >
            {CELEPOCKET_PRIMARY_ROLES.map((role) => (
              <option key={role} value={role}>
                {CELEPOCKET_ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="preference-style">Communication style</Label>
          <Input
            id="preference-style"
            value={form.communicationStyle}
            maxLength={80}
            onChange={(event) =>
              setForm((current) => ({ ...current, communicationStyle: event.target.value }))
            }
            className="min-h-[44px]"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="preference-autonomy">Autonomy</Label>
          <select
            id="preference-autonomy"
            value={form.autonomy}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                autonomy: event.target.value as CelePocketAutonomyMode,
              }))
            }
            className={controlClass}
          >
            {CELEPOCKET_AUTONOMY_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {CELEPOCKET_AUTONOMY_LABELS[mode]}
              </option>
            ))}
          </select>
        </div>
        <label className="flex min-h-[44px] items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="min-h-[44px] min-w-[44px]"
            checked={form.memoryEnabled}
            onChange={(event) => setForm((current) => ({ ...current, memoryEnabled: event.target.checked }))}
          />
          Memory enabled
        </label>
        <label className="flex min-h-[44px] items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="min-h-[44px] min-w-[44px]"
            checked={form.notificationsEnabled}
            onChange={(event) =>
              setForm((current) => ({ ...current, notificationsEnabled: event.target.checked }))
            }
          />
          Notifications enabled
        </label>
        <Button type="submit" className="min-h-[44px] w-full" disabled={saving}>
          {saving ? "Saving" : "Save preferences"}
        </Button>
      </form>

      <form className="space-y-3" onSubmit={(event) => void attemptTool(event)}>
        <p className="text-sm font-semibold text-slate-900 dark:text-white">External tool attempt</p>
        <div className="space-y-1.5">
          <Label htmlFor="autonomy-tool-name">Tool name</Label>
          <Input
            id="autonomy-tool-name"
            value={toolName}
            maxLength={80}
            onChange={(event) => setToolName(event.target.value)}
            className="min-h-[44px]"
          />
        </div>
        <Button type="submit" variant="outline" className="min-h-[44px] w-full" disabled={attempting || !toolName.trim()}>
          {attempting ? "Checking" : "Attempt tool"}
        </Button>
      </form>

      <div
        aria-live="polite"
        className="space-y-1 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <p className="font-semibold text-slate-900 dark:text-white">Status: {refusal.status}</p>
        <p>Executed: false</p>
        <p>{refusal.reason}</p>
        {refusal.toolName ? <p>Tool: {refusal.toolName}</p> : null}
        <p className="font-semibold text-slate-900 dark:text-white">{celepocketCopy("noExternalAction", locale)}</p>
      </div>

      {status ? <p className="text-sm text-slate-600 dark:text-slate-300">{status}</p> : null}
    </section>
  );
}
