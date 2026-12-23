"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminToolbar } from "@/components/admin/admin-toolbar";
import { PaginationBar } from "@/components/ui/pagination";
import { formatDate } from "@/lib/utils";
import { usePagination } from "@/hooks/use-pagination";
import { ADMIN_TABLE_LIMIT } from "@/lib/pagination";
import { ExternalLink, Star, Trash2 } from "lucide-react";
import type { UserRole } from "@prisma/client";

interface EventRow {
  id: string;
  slug: string;
  title: string;
  eventType: string;
  status: string;
  isPublic: boolean;
  publicBillboardOverride: "FORCE_PUBLIC" | "FORCE_PRIVATE" | null;
  isFeatured: boolean;
  hostName: string;
  startDate: string;
  organizer: { name: string; email: string | null };
  _count: { guests: number; tickets: number };
}

export function AdminEventsClient({ actorRole }: { actorRole: UserRole }) {
  const { page, setPage, resetPage, appendToParams } = usePagination(ADMIN_TABLE_LIMIT);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const load = useCallback(async () => {
    const params = appendToParams(new URLSearchParams());
    if (search) params.set("search", search);
    if (statusFilter) params.set("status", statusFilter);
    const res = await fetch(`/api/admin/events?${params}`);
    const d = await res.json();
    if (d.success) {
      setEvents(d.data.events);
      setTotal(d.data.total);
      setPages(Math.max(1, Math.ceil(d.data.total / (d.data.limit || ADMIN_TABLE_LIMIT))));
    }
  }, [search, statusFilter, appendToParams]);

  useEffect(() => {
    resetPage();
  }, [search, statusFilter, resetPage]);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  async function updateEvent(id: string, data: Record<string, unknown>) {
    await fetch("/api/admin/events", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...data }),
    });
    load();
  }

  async function removeEvent(id: string, title: string) {
    if (
      !confirm(
        `Permanently delete "${title}" and all invitations?\n\nThis cannot be undone. The event will be removed from the platform entirely.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/events?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(data.error || "Failed to permanently delete event");
      return;
    }
    if (data?.data?.mode && data.data.mode !== "deleted") {
      alert("Delete did not permanently remove the event.");
      return;
    }
    load();
  }

  return (
    <div className="space-y-6">
      <AdminToolbar
        title="Events"
        subtitle="Track, feature, publish, or remove all platform events."
        count={total}
        search={search}
        onSearchChange={setSearch}
        onRefresh={load}
      >
        <Select value={statusFilter || "all"} onValueChange={(v) => setStatusFilter(v === "all" ? "" : v)}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {["DRAFT", "PUBLISHED", "LIVE", "COMPLETED", "CANCELLED"].map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </AdminToolbar>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-slate-50 text-left text-slate-500">
                <th className="p-3">Event</th>
                <th className="p-3">Organizer</th>
                <th className="p-3">Type</th>
                <th className="p-3">Status</th>
                <th className="p-3">Guests</th>
                <th className="p-3">Date</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {events.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-slate-500">No events found</td></tr>
              ) : events.map((ev) => (
                <tr key={ev.id} className="border-b last:border-0 hover:bg-slate-50/50">
                  <td className="p-3">
                    <p className="font-medium">{ev.title}</p>
                    <p className="text-xs text-slate-400">{ev.slug}</p>
                  </td>
                  <td className="p-3">
                    <p>{ev.organizer.name}</p>
                    <p className="text-xs text-slate-400">{ev.organizer.email}</p>
                  </td>
                  <td className="p-3"><Badge variant="outline">{ev.eventType.replace(/_/g, " ")}</Badge></td>
                  <td className="p-3">
                    <Select value={ev.status} onValueChange={(v) => updateEvent(ev.id, { status: v })}>
                      <SelectTrigger className="h-8 w-32 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["DRAFT", "PUBLISHED", "LIVE", "COMPLETED", "CANCELLED"].map((s) => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="p-3">{ev._count.guests}</td>
                  <td className="p-3 text-slate-500">{formatDate(ev.startDate)}</td>
                  <td className="p-3">
                    <div className="flex flex-col items-start gap-2">
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" title="Feature" onClick={() => updateEvent(ev.id, { isFeatured: !ev.isFeatured })}>
                          <Star className={`h-3.5 w-3.5 ${ev.isFeatured ? "text-gold-500 fill-gold-500" : ""}`} />
                        </Button>
                        <Button size="sm" variant="ghost" asChild>
                          <Link href={`/events/${ev.slug}`} target="_blank"><ExternalLink className="h-3.5 w-3.5" /></Link>
                        </Button>
                        <Button size="sm" variant="ghost" className="text-red-600" onClick={() => removeEvent(ev.id, ev.title)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      {actorRole === "SUPER_ADMIN" ? (
                        <BillboardOverride
                          organizerPublic={ev.isPublic}
                          override={ev.publicBillboardOverride}
                          onChange={(publicBillboardOverride) => updateEvent(ev.id, { publicBillboardOverride })}
                        />
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <PaginationBar
            page={page}
            pages={pages}
            total={total}
            limit={ADMIN_TABLE_LIMIT}
            onPageChange={setPage}
            className="p-4 border-t"
          />
        </CardContent>
      </Card>
    </div>
  );
}

function BillboardOverride({
  organizerPublic,
  override,
  onChange,
}: {
  organizerPublic: boolean;
  override: "FORCE_PUBLIC" | "FORCE_PRIVATE" | null;
  onChange: (next: "FORCE_PUBLIC" | "FORCE_PRIVATE" | null) => void;
}) {
  return (
    <div className="max-w-[16rem] space-y-1.5">
      <p className="text-[11px] leading-snug text-slate-500">
        Organizer {organizerPublic ? "is announcing this" : "kept this private"}. Your choice overrides the organizer.
      </p>
      <div className="flex flex-wrap gap-1">
        <Button
          size="sm"
          variant={override === "FORCE_PUBLIC" ? "default" : "outline"}
          className="h-7 px-2 text-xs"
          onClick={() => onChange("FORCE_PUBLIC")}
        >
          Make public
        </Button>
        <Button
          size="sm"
          variant={override === "FORCE_PRIVATE" ? "default" : "outline"}
          className="h-7 px-2 text-xs"
          onClick={() => onChange("FORCE_PRIVATE")}
        >
          Keep private
        </Button>
        {override ? (
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => onChange(null)}>
            Use organizer choice
          </Button>
        ) : null}
      </div>
    </div>
  );
}
