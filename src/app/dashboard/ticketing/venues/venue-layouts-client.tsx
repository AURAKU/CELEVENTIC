"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Layout = {
  id: string;
  name: string;
  venueKind: string;
  status: string;
  version: number;
  _count?: { sections: number };
};

export function VenueLayoutsClient() {
  const [name, setName] = useState("");
  const [venueKind, setVenueKind] = useState("THEATRE");
  const [layouts, setLayouts] = useState<Layout[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sectionCode, setSectionCode] = useState("A");
  const [rows, setRows] = useState("4");
  const [seatsPerRow, setSeatsPerRow] = useState("8");

  const load = useCallback(async () => {
    const res = await fetch("/api/tickets/venues/layouts");
    const d = await res.json();
    if (d.success) setLayouts(d.data ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createLayout() {
    setBusy(true);
    setStatus(null);
    const res = await fetch("/api/tickets/venues/layouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, venueKind }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) {
      setStatus(d.error || "Create failed");
      return;
    }
    setStatus(`Draft layout ${d.data.id}`);
    setName("");
    await load();
  }

  async function addSection(layoutId: string) {
    setBusy(true);
    const rowCount = Math.min(40, Math.max(1, Number(rows) || 1));
    const seatCount = Math.min(80, Math.max(1, Number(seatsPerRow) || 1));
    const res = await fetch(`/api/tickets/venues/layouts/${layoutId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "addSection",
        code: sectionCode || "A",
        name: `Section ${sectionCode || "A"}`,
        zoneKind: "SEATED",
        priceZone: "STANDARD",
        rows: Array.from({ length: rowCount }, (_, i) => ({
          label: String(i + 1),
          seatCount,
          accessibleEvery: 8,
        })),
      }),
    });
    const d = await res.json();
    setBusy(false);
    setStatus(res.ok ? `Section added` : d.error);
    await load();
  }

  async function publish(layoutId: string) {
    setBusy(true);
    const res = await fetch(`/api/tickets/venues/layouts/${layoutId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "publish" }),
    });
    const d = await res.json();
    setBusy(false);
    setStatus(res.ok ? `Published v${d.data.version}` : d.error);
    await load();
  }

  return (
    <div className="space-y-4">
      <section className="space-y-2 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <Label>Layout name</Label>
        <Input className="min-h-[44px]" value={name} onChange={(e) => setName(e.target.value)} />
        <Label>Venue kind</Label>
        <select
          className="min-h-[44px] w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          value={venueKind}
          onChange={(e) => setVenueKind(e.target.value)}
        >
          {["STADIUM", "ARENA", "CINEMA", "THEATRE", "CONCERT_HALL", "CONFERENCE", "HOSPITALITY", "MIXED"].map(
            (t) => (
              <option key={t} value={t}>
                {t}
              </option>
            )
          )}
        </select>
        <Button
          className="min-h-[44px] w-full"
          disabled={busy || name.length < 2}
          onClick={() => void createLayout()}
        >
          Create draft layout
        </Button>
      </section>

      <section className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
        <div>
          <Label>Section code</Label>
          <Input className="min-h-[40px]" value={sectionCode} onChange={(e) => setSectionCode(e.target.value)} />
        </div>
        <div>
          <Label>Rows</Label>
          <Input className="min-h-[40px]" value={rows} onChange={(e) => setRows(e.target.value)} />
        </div>
        <div>
          <Label>Seats/row</Label>
          <Input className="min-h-[40px]" value={seatsPerRow} onChange={(e) => setSeatsPerRow(e.target.value)} />
        </div>
      </section>

      <ul className="space-y-2">
        {layouts.map((l) => (
          <li key={l.id} className="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
            <p className="text-sm font-semibold">
              {l.name} · {l.venueKind}
            </p>
            <p className="text-xs text-slate-500">
              {l.status} · v{l.version} · {l._count?.sections ?? 0} sections
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" disabled={busy} onClick={() => void addSection(l.id)}>
                Add section
              </Button>
              {l.status === "DRAFT" ? (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void publish(l.id)}>
                  Publish
                </Button>
              ) : null}
              <Button size="sm" variant="outline" asChild>
                <Link href={`/dashboard/ticketing/venues/layouts/${l.id}`}>Seat map</Link>
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <Button asChild variant="outline" className="min-h-[44px] w-full">
        <Link href="/dashboard/tickets">Ticket offers / studio (TIX-1)</Link>
      </Button>
      <Button asChild variant="outline" className="min-h-[44px] w-full">
        <Link href="/dashboard/ticketing/studio">Ticket Studio (TIX-3)</Link>
      </Button>
      {status ? <p className="text-sm text-slate-600">{status}</p> : null}
    </div>
  );
}
