"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  localizeLayoutStatus,
  localizeVenueKind,
} from "@/lib/dashboard/organizer-chrome-i18n";

type Layout = {
  id: string;
  name: string;
  venueKind: string;
  status: string;
  version: number;
  _count?: { sections: number };
};

const VENUE_KINDS = [
  "STADIUM",
  "ARENA",
  "CINEMA",
  "THEATRE",
  "CONCERT_HALL",
  "CONFERENCE",
  "HOSPITALITY",
  "MIXED",
] as const;

export function VenueLayoutsClient() {
  const { t } = useLocale();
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
      setStatus(d.error || t("dashboard.tix_create_fail"));
      return;
    }
    setStatus(t("dashboard.tix_draft_layout", { id: d.data.id }));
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
    setStatus(res.ok ? t("dashboard.tix_section_added") : d.error);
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
    setStatus(res.ok ? t("dashboard.tix_published_v", { n: d.data.version }) : d.error);
    await load();
  }

  return (
    <div className="space-y-4">
      <section className="space-y-2 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <Label>{t("dashboard.tix_layout_name")}</Label>
        <Input className="min-h-[44px]" value={name} onChange={(e) => setName(e.target.value)} />
        <Label>{t("dashboard.tix_venue_kind")}</Label>
        <select
          className="min-h-[44px] w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          value={venueKind}
          onChange={(e) => setVenueKind(e.target.value)}
        >
          {VENUE_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {localizeVenueKind(kind, t)}
            </option>
          ))}
        </select>
        <Button
          className="min-h-[44px] w-full"
          disabled={busy || name.length < 2}
          onClick={() => void createLayout()}
        >
          {t("dashboard.tix_create_layout")}
        </Button>
      </section>

      <section className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
        <div>
          <Label>{t("dashboard.tix_section_code")}</Label>
          <Input className="min-h-[40px]" value={sectionCode} onChange={(e) => setSectionCode(e.target.value)} />
        </div>
        <div>
          <Label>{t("dashboard.tix_rows")}</Label>
          <Input className="min-h-[40px]" value={rows} onChange={(e) => setRows(e.target.value)} />
        </div>
        <div>
          <Label>{t("dashboard.tix_seats_row")}</Label>
          <Input className="min-h-[40px]" value={seatsPerRow} onChange={(e) => setSeatsPerRow(e.target.value)} />
        </div>
      </section>

      <ul className="space-y-2">
        {layouts.map((layout) => (
          <li key={layout.id} className="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
            <p className="text-sm font-semibold">
              {layout.name} · {localizeVenueKind(layout.venueKind, t)}
            </p>
            <p className="text-xs text-slate-500">
              {localizeLayoutStatus(layout.status, t)} · v{layout.version} · {t("dashboard.tix_sections_n", { n: layout._count?.sections ?? 0 })}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" disabled={busy} onClick={() => void addSection(layout.id)}>
                {t("dashboard.tix_add_section")}
              </Button>
              {layout.status === "DRAFT" ? (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void publish(layout.id)}>
                  {t("dashboard.tix_publish")}
                </Button>
              ) : null}
              <Button size="sm" variant="outline" asChild>
                <Link href={`/dashboard/ticketing/venues/layouts/${layout.id}`}>{t("dashboard.tix_seat_map")}</Link>
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <Button asChild variant="outline" className="min-h-[44px] w-full">
        <Link href="/dashboard/tickets">{t("dashboard.tix_offers_link")}</Link>
      </Button>
      <Button asChild variant="outline" className="min-h-[44px] w-full">
        <Link href="/dashboard/ticketing/studio">{t("dashboard.tix_studio_link")}</Link>
      </Button>
      {status ? <p className="text-sm text-slate-600">{status}</p> : null}
    </div>
  );
}
