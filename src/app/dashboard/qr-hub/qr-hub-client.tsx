"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Copy,
  Download,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  Settings2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PaginationBar } from "@/components/ui/pagination";
import { EventPicker } from "@/components/dashboard/event-picker";
import { useEventContext } from "@/hooks/use-event-context";
import type { QrHubAssetCard, QrHubAssetKind } from "@/lib/qr-hub/types";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeQrHubKind, localizeQrHubSeed, localizeQrHubStatus } from "@/lib/dashboard/organizer-chrome-i18n";

type HubData = {
  event: { id: string; title: string; slug: string };
  assets: QrHubAssetCard[];
  vendor: {
    manualCode: string;
    tokenVersion: number;
    status: string;
    warning: string;
    variants: Array<{ roleKey: string; roleHeading: string }>;
    qrPreviewUrl: string | null;
    url: string | null;
  } | null;
  guestPasses: {
    items: Array<{
      id: string;
      displayName: string;
      code: string;
      status: string;
      partySize: number;
      admittedCount: number;
    }>;
    page: number;
    pages: number;
    total: number;
    limit: number;
  };
  vendorScans: {
    items: Array<{
      id: string;
      result: string;
      gate: string | null;
      operatorRoleNote: string | null;
      createdAt: string;
    }>;
    page: number;
    pages: number;
    total: number;
    limit: number;
  };
  permissions: {
    canManage: boolean;
    canDownload: boolean;
    canManageVendor: boolean;
    canViewScans: boolean;
  };
};

/**
 * Kinds the generic print pack can render. `EVENT_GUIDE_OFFLINE` is absent on
 * purpose: a venue-local code is meaningless without the "works only on the
 * event Wi-Fi" warning beside it, and only the Event Guide's own Signs tab
 * lays that out. Printing it from here would put an apparently-dead QR on a
 * welcome board.
 */
const PACK_KINDS: QrHubAssetKind[] = [
  "GIFT",
  "MENU",
  "SEATING",
  "MEMORY_UPLOAD",
  "MEMORY_ALBUM",
  "PROGRAMME",
  "EVENT_GUIDE",
  "VENUE",
  "HELP",
  "VENDOR",
  "CUSTOM",
];

export function QrHubClient() {
  const { t, locale } = useLocale();
  const { events, eventId, setEventId, loading: eventsLoading } = useEventContext();
  const [tab, setTab] = useState<
    "overview" | "vendor" | "passes" | "print" | "scans" | "settings"
  >("overview");
  const [data, setData] = useState<HubData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [passPage, setPassPage] = useState(1);
  const [scanPage, setScanPage] = useState(1);
  const [packKinds, setPackKinds] = useState<QrHubAssetKind[]>([
    "GIFT",
    "MENU",
    "SEATING",
    "VENDOR",
    "MEMORY_UPLOAD",
  ]);
  const [customTitle, setCustomTitle] = useState("");
  const [customUrl, setCustomUrl] = useState("");

  const load = useCallback(async () => {
    if (!eventId) return;
    setLoading(true);
    setError("");
    const res = await fetch(
      `/api/qr-hub?eventId=${eventId}&passPage=${passPage}&scanPage=${scanPage}`
    );
    const payload = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(payload.error ?? t("dashboard.qrh_load_fail"));
      return;
    }
    setData(payload.data);
  }, [eventId, passPage, scanPage, t]);

  useEffect(() => {
    if (eventId) void load();
  }, [eventId, load]);

  async function act(action: string, body: Record<string, unknown> = {}) {
    if (!eventId) return;
    setBusy(action);
    setError("");
    setNotice("");
    const res = await fetch("/api/qr-hub", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId, action, ...body }),
    });
    const payload = await res.json();
    setBusy(null);
    if (!res.ok) {
      setError(payload.error ?? t("dashboard.qrh_action_fail"));
      return;
    }
    setNotice(t("dashboard.qrh_updated"));
    await load();
  }

  async function downloadPack(format: "png" | "svg" | "pdf") {
    if (!eventId) return;
    setBusy(`pack-${format}`);
    setError("");
    const res = await fetch("/api/qr-hub/pack", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId, kinds: packKinds, format, size: 1024, perPage: 2 }),
    });
    setBusy(null);
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setError((payload as { error?: string }).error ?? t("dashboard.qrh_pack_fail"));
      return;
    }
    const blob = await res.blob();
    const cd = res.headers.get("Content-Disposition") || "";
    const match = /filename=\"([^\"]+)\"/.exec(cd);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = match?.[1] || `qr-pack.${format === "pdf" ? "pdf" : "zip"}`;
    a.click();
    URL.revokeObjectURL(a.href);
    setNotice(t("dashboard.qrh_pack_ok"));
  }

  const grouped = useMemo(() => data?.assets ?? [], [data]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-bold sm:text-2xl">{t("dashboard.qrh_title")}</h1>
        <p className="page-subtitle">
          {t("dashboard.qrh_lede")}
        </p>
      </header>

      <Card>
        <CardContent className="p-4">
          <EventPicker events={events} value={eventId} onChange={setEventId} loading={eventsLoading} />
        </CardContent>
      </Card>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}

      {!eventId ? (
        <Card>
          <CardContent className="p-10 text-center text-slate-500">
            {t("dashboard.qrh_choose")}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 border-b">
            {(
              [
                ["overview", t("dashboard.qrh_tab_overview")],
                ["vendor", t("dashboard.qrh_tab_vendor")],
                ["passes", t("dashboard.qrh_tab_passes")],
                ["print", t("dashboard.qrh_tab_print")],
                ["scans", t("dashboard.qrh_tab_scans")],
                ["settings", t("dashboard.qrh_tab_settings")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3 py-2 text-sm font-semibold ${
                  tab === id ? "border-b-2 border-brand-600 text-brand-700" : "text-slate-500"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading && !data ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : null}

          {tab === "overview" && data ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {grouped.map((asset) => (
                <AssetCard key={`${asset.kind}-${asset.title}`} asset={asset} />
              ))}
            </div>
          ) : null}

          {tab === "vendor" && data ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("dashboard.qrh_vendor_title")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                  {data.vendor?.warning ||
                    t("dashboard.qrh_vendor_warn")}
                </p>
                <p className="text-sm">
                  {t("dashboard.qrh_status")} <Badge>{data.vendor?.status ?? t("dashboard.qrh_none")}</Badge> · {t("dashboard.qrh_code")}{" "}
                  <strong className="tracking-widest">{data.vendor?.manualCode ?? t("dashboard.qrh_none")}</strong> ·
                  {t("dashboard.qrh_version", { n: data.vendor?.tokenVersion ?? t("dashboard.qrh_none") })}
                </p>
                {data.vendor?.qrPreviewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={data.vendor.qrPreviewUrl}
                    alt={t("dashboard.qrh_vendor_qr_alt")}
                    className="h-40 w-40 rounded-lg border"
                  />
                ) : null}
                <div className="flex flex-wrap gap-2">
                  {data.permissions.canManageVendor ? (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy === "regenerate_vendor"}
                        onClick={() => void act("regenerate_vendor")}
                      >
                        {t("dashboard.qrh_regen")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy === "revoke_vendor"}
                        onClick={() => void act("revoke_vendor", { reason: "Revoked from QR Hub" })}
                      >
                        {t("dashboard.qrh_revoke")}
                      </Button>
                    </>
                  ) : null}
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                    {t("dashboard.qrh_variants")}
                  </p>
                  <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                    {(data.vendor?.variants ?? []).map((v) => (
                      <li key={v.roleKey} className="rounded-lg border px-3 py-2 text-sm font-semibold">
                        {v.roleHeading}
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {tab === "passes" && data ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("dashboard.qrh_passes_title")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-slate-600">
                  {t("dashboard.qrh_passes_lede")}
                </p>
                {data.guestPasses.items.map((pass) => (
                  <div
                    key={pass.id}
                    className="flex items-center justify-between rounded-xl border px-3 py-2 text-sm"
                  >
                    <div>
                      <p className="font-semibold">{pass.displayName}</p>
                      <p className="text-xs text-slate-500">
                        {t("dashboard.qrh_pass_meta", { code: pass.code, admitted: pass.admittedCount, party: pass.partySize, status: pass.status })}
                      </p>
                    </div>
                  </div>
                ))}
                <PaginationBar
                  page={data.guestPasses.page}
                  pages={data.guestPasses.pages}
                  total={data.guestPasses.total}
                  limit={data.guestPasses.limit}
                  onPageChange={setPassPage}
                />
              </CardContent>
            </Card>
          ) : null}

          {tab === "print" && data ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("dashboard.qrh_pack_title")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2 sm:grid-cols-2">
                  {PACK_KINDS.map((kind) => (
                    <label key={kind} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={packKinds.includes(kind)}
                        onChange={(e) =>
                          setPackKinds((prev) =>
                            e.target.checked ? [...prev, kind] : prev.filter((k) => k !== kind)
                          )
                        }
                      />
                      {localizeQrHubKind(kind, t)}
                    </label>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={!data.permissions.canDownload || busy === "pack-png"}
                    onClick={() => void downloadPack("png")}
                  >
                    <Download className="h-4 w-4" /> {t("dashboard.qrh_zip_png")}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={!data.permissions.canDownload || busy === "pack-svg"}
                    onClick={() => void downloadPack("svg")}
                  >
                    {t("dashboard.qrh_zip_svg")}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={!data.permissions.canDownload || busy === "pack-pdf"}
                    onClick={() => void downloadPack("pdf")}
                  >
                    {t("dashboard.qrh_pdf")}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => void load()}>
                    <RefreshCw className="h-4 w-4" /> {t("dashboard.qrh_refresh")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {tab === "scans" && data ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("dashboard.qrh_scans_title")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {!data.permissions.canViewScans ? (
                  <p className="text-sm text-slate-500">{t("dashboard.qrh_scans_denied")}</p>
                ) : data.vendorScans.items.length === 0 ? (
                  <p className="text-sm text-slate-500">{t("dashboard.qrh_scans_empty")}</p>
                ) : (
                  <>
                    {data.vendorScans.items.map((scan) => (
                      <div key={scan.id} className="rounded-lg border px-3 py-2 text-sm">
                        <strong>{scan.result}</strong>
                        {scan.operatorRoleNote ? ` · ${scan.operatorRoleNote}` : ""}
                        {scan.gate ? ` · ${scan.gate}` : ""}
                        <span className="text-xs text-slate-500">
                          {" "}
                          · {new Date(scan.createdAt).toLocaleString(locale === "fr" ? "fr-FR" : locale === "zh" ? "zh-CN" : "en-GB")}
                        </span>
                      </div>
                    ))}
                    <PaginationBar
                      page={data.vendorScans.page}
                      pages={data.vendorScans.pages}
                      total={data.vendorScans.total}
                      limit={data.vendorScans.limit}
                      onPageChange={setScanPage}
                    />
                  </>
                )}
              </CardContent>
            </Card>
          ) : null}

          {tab === "settings" && data ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("dashboard.qrh_custom_title")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label>{t("dashboard.qrh_custom_name")}</Label>
                  <Input value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>{t("dashboard.qrh_custom_url")}</Label>
                  <Input value={customUrl} onChange={(e) => setCustomUrl(e.target.value)} />
                </div>
                <Button
                  disabled={!data.permissions.canManage || busy === "create_custom"}
                  onClick={() =>
                    void act("create_custom", { title: customTitle, destinationUrl: customUrl })
                  }
                >
                  <Settings2 className="h-4 w-4" /> {t("dashboard.qrh_custom_create")}
                </Button>
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}

function AssetCard({ asset }: { asset: QrHubAssetCard }) {
  const { t } = useLocale();
  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{localizeQrHubKind(asset.kind, t)}</p>
            <h3 className="font-semibold">{localizeQrHubSeed(asset.title, t)}</h3>
            <p className="mt-1 text-sm text-slate-600">{localizeQrHubSeed(asset.purpose, t)}</p>
          </div>
          <Badge variant={asset.enabled ? "success" : "outline"}>{localizeQrHubStatus(asset.statusLabel, t)}</Badge>
        </div>
        {asset.qrPreviewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={asset.qrPreviewUrl} alt="" className="h-28 w-28 rounded-md border bg-white" loading="lazy" />
        ) : (
          <div className="flex h-28 w-28 items-center justify-center rounded-md border bg-slate-50">
            <QrCode className="h-8 w-8 text-slate-300" />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {asset.url ? (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void navigator.clipboard.writeText(asset.url!)}
              >
                <Copy className="h-3.5 w-3.5" /> {t("dashboard.qrh_copy")}
              </Button>
              <a href={asset.url} target="_blank" rel="noopener noreferrer">
                <Button size="sm" variant="outline" type="button">
                  <ExternalLink className="h-3.5 w-3.5" /> {t("dashboard.qrh_open")}
                </Button>
              </a>
              <a
                href={`${asset.qrPreviewUrl}&size=1024&download=1`}
                download
              >
                <Button size="sm" variant="outline" type="button">
                  <Download className="h-3.5 w-3.5" /> PNG
                </Button>
              </a>
            </>
          ) : null}
          {asset.openStudioHref ? (
            <a href={asset.openStudioHref}>
              <Button size="sm" variant="outline" type="button">
                {t("dashboard.qrh_studio")}
              </Button>
            </a>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
