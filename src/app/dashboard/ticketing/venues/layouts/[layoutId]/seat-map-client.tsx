"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";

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

export function SeatMapClient({ layoutId }: { layoutId: string }) {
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
      setStatus(d.error || "Reservation failed");
      await load();
      return;
    }
    setExpiresAt(d.data.expiresAt);
    setStatus(`Held ${selected.length} seat(s) · TTL ${d.data.ttlSeconds}s`);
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
      setStatus(d.error || "Release failed");
      await load();
      return;
    }
    setStatus(`Released ${d.data.released} hold(s). No payment was taken or refunded.`);
    setReleaseSelected([]);
    await load();
  }

  return (
    <div className="space-y-4">
      {meta ? (
        <p className="text-sm text-slate-600">
          {meta.name} · {meta.status} · v{meta.version}
        </p>
      ) : null}

      {sections.map((sec) => (
        <section key={sec.id} className="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
          <p className="mb-2 text-sm font-semibold">
            {sec.name} ({sec.zoneKind})
            {sec.priceZone ? ` · ${sec.priceZone}` : ""}
          </p>
          {sec.zoneKind === "STANDING" ? (
            <p className="text-xs text-slate-500">Standing / GA zone — capacity managed via ticket offers</p>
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
                          title={`${seat.label}${seat.accessible ? " accessible" : ""}`}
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
        Hold {selected.length || ""} seat(s)
      </Button>
      <Button
        className="min-h-[44px] w-full"
        variant="outline"
        disabled={busy || releaseSelected.length === 0}
        onClick={() => void releaseHeld()}
      >
        Release {releaseSelected.length || ""} held seat(s)
      </Button>
      {expiresAt ? (
        <p className="text-xs text-slate-500">Hold expires {new Date(expiresAt).toLocaleTimeString()}</p>
      ) : null}
      {status ? <p className="text-sm text-slate-600">{status}</p> : null}
      <p className="text-[11px] text-slate-400">
        A hold expires on its own. Releasing it early returns an unsold seat. This screen does not take payment or issue a refund.
      </p>
    </div>
  );
}
