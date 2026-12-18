"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";

type ReportRow = {
  id: string;
  reporterUserId: string;
  targetUserId: string | null;
  threadId: string | null;
  messageId: string | null;
  category: string;
  details: string | null;
  status: string;
  createdAt: string;
};

type Payload = {
  page: number;
  total: number;
  pages: number;
  items: ReportRow[];
  unrestrictedPrivateMessages: boolean;
};

const COPY = {
  en: {
    title: "CeleMe safety reports",
    lead: "Report metadata only. Private message bodies are not loaded.",
    loadFail: "Could not load CeleMe reports.",
    empty: "No reports in this page.",
    previous: "Previous",
    next: "Next",
    reviewed: "Mark reviewed",
    dismissed: "Dismiss",
    reopen: "Reopen",
    privateOff: "Private messages stay closed to this view.",
  },
  fr: {
    title: "Signalements de sécurité CeleMe",
    lead: "Métadonnées de signalement uniquement. Le corps des messages privés n’est pas chargé.",
    loadFail: "Impossible de charger les signalements CeleMe.",
    empty: "Aucun signalement sur cette page.",
    previous: "Précédent",
    next: "Suivant",
    reviewed: "Marquer comme examiné",
    dismissed: "Classer",
    reopen: "Rouvrir",
    privateOff: "Les messages privés restent fermés dans cette vue.",
  },
  zh: {
    title: "CeleMe 安全举报",
    lead: "仅显示举报元数据。不会加载私信正文。",
    loadFail: "无法加载 CeleMe 举报。",
    empty: "本页没有举报。",
    previous: "上一页",
    next: "下一页",
    reviewed: "标为已审",
    dismissed: "驳回",
    reopen: "重新打开",
    privateOff: "此视图不会打开私信。",
  },
} as const;

function copyFor(locale: string) {
  const base = locale.trim().toLowerCase().split(/[-_]/)[0];
  if (base === "fr") return COPY.fr;
  if (base === "zh") return COPY.zh;
  return COPY.en;
}

export function AdminCeleMeClient() {
  const { locale } = useLocale();
  const copy = copyFor(locale);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load(nextPage: number) {
    const res = await fetch(`/api/admin/celeme/reports?page=${nextPage}&limit=20`);
    const json = (await res.json().catch(() => null)) as { success?: boolean; data?: Payload; error?: string } | null;
    if (!res.ok || !json?.success || !json.data) {
      setError(json?.error || copy.loadFail);
      return;
    }
    setError(null);
    setData(json.data);
  }

  useEffect(() => {
    void load(page).catch(() => setError(copy.loadFail));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  async function setStatus(id: string, status: "OPEN" | "REVIEWED" | "DISMISSED") {
    setBusyId(id);
    try {
      const res = await fetch("/api/admin/celeme/reports", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(json?.error || copy.loadFail);
        return;
      }
      await load(page);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{copy.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{copy.lead}</p>
        <p className="mt-1 text-xs text-slate-500">{copy.privateOff}</p>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {(data?.items ?? []).length === 0 && data ? <p className="text-sm text-slate-600">{copy.empty}</p> : null}
      <ul className="space-y-3">
        {(data?.items ?? []).map((row) => (
          <li key={row.id} className="rounded-xl border border-slate-200 p-3 text-sm">
            <p className="font-semibold text-slate-900">
              {row.category} · {row.status}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-500">
              {row.reporterUserId}
              {row.targetUserId ? ` → ${row.targetUserId}` : ""}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              thread {row.threadId ?? "—"} · message {row.messageId ?? "—"} · {row.createdAt}
            </p>
            {row.details ? <p className="mt-2 text-slate-700">{row.details}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-lg border px-3 py-2 text-xs disabled:opacity-50"
                disabled={busyId === row.id || row.status === "REVIEWED"}
                onClick={() => void setStatus(row.id, "REVIEWED")}
              >
                {copy.reviewed}
              </button>
              <button
                type="button"
                className="rounded-lg border px-3 py-2 text-xs disabled:opacity-50"
                disabled={busyId === row.id || row.status === "DISMISSED"}
                onClick={() => void setStatus(row.id, "DISMISSED")}
              >
                {copy.dismissed}
              </button>
              <button
                type="button"
                className="rounded-lg border px-3 py-2 text-xs disabled:opacity-50"
                disabled={busyId === row.id || row.status === "OPEN"}
                onClick={() => void setStatus(row.id, "OPEN")}
              >
                {copy.reopen}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <button
          type="button"
          className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          {copy.previous}
        </button>
        <button
          type="button"
          className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50"
          disabled={!data || page >= data.pages}
          onClick={() => setPage((p) => p + 1)}
        >
          {copy.next}
        </button>
      </div>
    </div>
  );
}
