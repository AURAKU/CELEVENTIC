"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/i18n/locale-provider";
import { celepalmCopy } from "@/lib/celepalm/copy";

type ManagePayload = {
  roles: {
    primarySide: "LEFT" | "RIGHT" | null;
    alternativeSide: "LEFT" | "RIGHT" | null;
    disabledSides: { left: boolean; right: boolean };
    permissions: { accountVerification: boolean; eventAdmission: boolean; paymentAuthorization: false };
  };
  credentials: Array<{
    palmSide: "LEFT" | "RIGHT";
    assurance: string;
    enrolledAt: string;
    disabled: boolean;
  }>;
  recovery: { qrNfcFallback: true; pinOrPasskey: true; accountRecoveryPath: string };
};

type ActivityRow = { id: string; kind: string; detail: string; createdAt: string };

export function CelePalmManagePanel({
  stepUpPassword,
  onReplace,
}: {
  stepUpPassword: string;
  onReplace: (side: "LEFT" | "RIGHT") => void;
}) {
  const { locale } = useLocale();
  const [manage, setManage] = useState<ManagePayload | null>(null);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [m, a] = await Promise.all([
      fetch("/api/v2/celepalm/manage").then((r) => r.json()),
      fetch("/api/v2/celepalm/security-activity?limit=8").then((r) => r.json()),
    ]);
    if (m.success && m.data) setManage(m.data);
    if (a.success && a.data?.items) setActivity(a.data.items);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function postManage(body: Record<string, unknown>) {
    if (!stepUpPassword.trim()) {
      setMessage(celepalmCopy("stepUpHint", locale));
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v2/celepalm/manage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, password: stepUpPassword }),
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string };
      if (!res.ok || !json?.success) {
        setMessage(json?.error ?? celepalmCopy("consentSaveFail", locale));
        return;
      }
      setMessage(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!manage) return null;

  return (
    <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
      <h3 className="text-sm font-semibold">{celepalmCopy("manageTitle", locale)}</h3>
      <p className="text-xs text-slate-500">{celepalmCopy("manageHint", locale)}</p>
      <p className="text-xs text-slate-600">
        {celepalmCopy("primaryPalm", locale)}: {manage.roles.primarySide ?? "—"} ·{" "}
        {celepalmCopy("alternativePalm", locale)}: {manage.roles.alternativeSide ?? "—"}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {(["LEFT", "RIGHT"] as const).map((side) => {
          const cred = manage.credentials.find((c) => c.palmSide === side);
          const disabled = side === "LEFT" ? manage.roles.disabledSides.left : manage.roles.disabledSides.right;
          return (
            <div key={side} className="rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">{side}</p>
              <p className="mt-1 text-[11px] text-slate-500">
                {cred ? cred.assurance : celepalmCopy("statusNotEnrolled", locale)}
                {disabled ? " · disabled" : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy || !cred}
                  onClick={() => void postManage({ action: "set-primary", side })}
                >
                  {celepalmCopy("primaryPalm", locale)}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy || !cred}
                  onClick={() => onReplace(side)}
                >
                  {celepalmCopy("replacePalm", locale)}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy || !cred}
                  onClick={() =>
                    void postManage({ action: "disable-side", side, disabled: !disabled })
                  }
                >
                  {disabled ? celepalmCopy("enableSide", locale) : celepalmCopy("disableSide", locale)}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy || !cred}
                  onClick={() => void postManage({ action: "revoke-side", side })}
                >
                  {celepalmCopy("revokeSide", locale)}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          disabled={busy}
          checked={manage.roles.permissions.accountVerification}
          onChange={(e) =>
            void postManage({ action: "permissions", accountVerification: e.target.checked })
          }
          className="h-5 w-5"
        />
        {celepalmCopy("permAccountVerify", locale)}
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          disabled={busy}
          checked={manage.roles.permissions.eventAdmission}
          onChange={(e) => void postManage({ action: "permissions", eventAdmission: e.target.checked })}
          className="h-5 w-5"
        />
        {celepalmCopy("permEventAdmission", locale)}
      </label>
      <p className="text-xs text-slate-500">{celepalmCopy("recoveryFallback", locale)}</p>
      <p className="text-xs text-slate-500">{celepalmCopy("revokeNeedsStepUp", locale)}</p>
      <div>
        <h4 className="text-xs font-semibold text-slate-700">{celepalmCopy("securityActivity", locale)}</h4>
        <ul className="mt-1 max-h-32 space-y-1 overflow-y-auto text-[11px] text-slate-500">
          {activity.map((row) => (
            <li key={row.id}>
              {row.createdAt.slice(0, 19)} · {row.kind}
            </li>
          ))}
        </ul>
      </div>
      {message ? (
        <p className="text-xs text-amber-800" role="status">
          {message}
        </p>
      ) : null}
    </section>
  );
}