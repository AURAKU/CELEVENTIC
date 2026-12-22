"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  localizeLayoutStatus,
  localizeZoneKind,
} from "@/lib/dashboard/organizer-chrome-i18n";

type Seat = {
  id: string;
  label: string;
  status: string;
  accessible: boolean;
  priceZone: string | null;
  rowId: string | null;
};

type Row = { id: string; label: string };
type Section = {
  id: string;
  code: string;
  name: string;
  zoneKind: string;
  priceZone: string | null;
  rows: Row[];
  seats: Seat[];
};

function dateLocale(locale: string) {
  if (locale === "fr") return "fr-FR";
  if (locale === "zh") return "zh-CN";
  return "en-GB";
}

export function SeatMapClient({ layoutId }: { layoutId: string }) {
  const { t, locale } = useLocale();
  const [sections, setSections] = useState<Section[]>([]);
  const [meta, setMeta] = useState<{ name: string; status: string; version: number } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [releaseSelected, setReleaseSelected] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/tickets/venues/layouts/${layoutId}`);
    const d = await res.json();
    if (!d.success) return;
    setSections(d.data.sections ?? []);
    setMeta({ name: d.data.name, status: d.data.status, version: d.data.version });
  }, [layoutId]);

  useEffect(() => {
    void load();
  }, [load]);

  const seatIndex = useMemo(() => {
    const map = new Map<string, Seat[]>();
    for (const sec of sections) {
      for (const seat of sec.seats) {
        const key = `${sec.id}:${seat.rowId ?? "_"}`;
        const list = map.get(key) ?? [];
        list.push(seat);
        map.set(key, list);
      }
    }
    return map;
  }, [sections]);

  function toggle(seatId: string, availability: string) {
    if (availability === "HELD") {
      setReleaseSelected((prev) =>
        prev.includes(seatId) ? prev.filter((x) => x !== seatId) : [...prev, seatId]
      );
      return;
    }
    if (availability !== "AVAILABLE") return;
    setSelected((prev) =>
      prev.includes(seatId) ? prev.filter((x) => x !== seatId) : [...prev, seatId]
    );
  }

  async function reserve() {
    if (!selected.length) return;
    setBusy(true);
    setStatus(null);
    const res = await fetch(`/api/tickets/venues/layouts/${layoutId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "holdSeats", seatIds: selected }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) {
      setStatus(d.error || t("dashboard.tix_reserve_fail"));
      await load();
      return;
    }
    setExpiresAt(d.data.expiresAt);
    setStatus(t("dashboard.tix_held", { n: selected.length, ttl: d.data.ttlSeconds }));
    setSelected([]);
    await load();
  }

  async function releaseHeld() {
    if (!releaseSelected.length) return;
    setBusy(true);
    setStatus(null);
    const res = await fetch(`/api/tickets/venues/layouts/${layoutId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "releaseHolds", seatIds: releaseSelected }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) {
      setStatus(d.error || t("dashboard.tix_release_fail"));
      await load();
      return;
    }
    setStatus(t("dashboard.tix_released", { n: d.data.released }));
    setReleaseSelected([]);
    await load();
  }

  return (
    <div className="space-y-4">
      {meta ? (
        <p className="text-sm text-slate-600">
          {meta.name} · {localizeLayoutStatus(meta.status, t)} · v{meta.version}
        </p>
      ) : null}

      {sections.map((sec) => (
        <section key={sec.id} className="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
          <p className="mb-2 text-sm font-semibold">
            {sec.name} ({localizeZoneKind(sec.zoneKind, t)})
            {sec.priceZone ? ` · ${sec.priceZone}` : ""}
          </p>
          {sec.zoneKind === "STANDING" ? (
            <p className="text-xs text-slate-500">{t("dashboard.tix_standing")}</p>
          ) : (
            <div className="space-y-2 overflow-x-auto">
              {sec.rows.map((row) => {
                const seats = seatIndex.get(`${sec.id}:${row.id}`) ?? [];
                return (
                  <div key={row.id} className="flex items-center gap-1">
                    <span className="w-6 shrink-0 text-[10px] text-slate-400">{row.label}</span>
                    {seats.map((seat) => {
                      const isSel = selected.includes(seat.id);
                      const isRelease = releaseSelected.includes(seat.id);
                      const color =
                        seat.status === "SOLD"
                          ? "bg-slate-400"
                          : isRelease
                            ? "bg-rose-600 text-white"
                            : seat.status === "HELD"
                            ? "bg-amber-400"
                            : seat.status === "BLOCKED"
                              ? "bg-rose-300"
                              : isSel
                                ? "bg-violet-600 text-white"
                                : seat.accessible
                                  ? "bg-sky-500 text-white"
                                  : "bg-emerald-500 text-white";
                      return (
                        <button
                          key={seat.id}
                          type="button"
                          title={`${seat.label}${seat.accessible ? ` ${t("dashboard.tix_accessible")}` : ""}`}
                          disabled={seat.status !== "AVAILABLE" && seat.status !== "HELD"}
                          onClick={() => toggle(seat.id, seat.status)}
                          className={`h-8 min-w-[32px] rounded-md px-1 text-[10px] font-semibold ${color}`}
                        >
                          {seat.label}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ))}

      <Button
        className="min-h-[44px] w-full"
        disabled={busy || selected.length === 0}
        onClick={() => void reserve()}
      >
        {t("dashboard.tix_hold_n", { n: selected.length || "" })}
      </Button>
      <Button
        className="min-h-[44px] w-full"
        variant="outline"
        disabled={busy || releaseSelected.length === 0}
        onClick={() => void releaseHeld()}
      >
        {t("dashboard.tix_release_n", { n: releaseSelected.length || "" })}
      </Button>
      {expiresAt ? (
        <p className="text-xs text-slate-500">
          {t("dashboard.tix_hold_expires", { time: new Date(expiresAt).toLocaleTimeString(dateLocale(locale)) })}
        </p>
      ) : null}
      {status ? <p className="text-sm text-slate-600">{status}</p> : null}
      <p className="text-[11px] text-slate-400">
        {t("dashboard.tix_hold_note")}
      </p>
    </div>
  );
}
