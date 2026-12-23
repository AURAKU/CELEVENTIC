"use client";

import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { UserEvent } from "@/hooks/use-event-context";
import { formatDate } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";

interface EventPickerProps {
  events: UserEvent[];
  value: string;
  onChange: (id: string) => void;
  loading?: boolean;
  label?: string;
}

export function EventPicker({ events, value, onChange, loading, label }: EventPickerProps) {
  const { t } = useLocale();
  const fieldLabel = label ?? t("ecosystem.tickets_select_event");
  if (loading) {
    return <p className="text-sm text-slate-500">{t("ecosystem.tickets_loading_events")}</p>;
  }

  if (events.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-brand-200/60 bg-brand-50/30 p-6 text-center">
        <p className="text-sm text-slate-500 mb-3">{t("ecosystem.tickets_empty")}</p>
        <Button asChild size="sm">
          <Link href="/dashboard/events/create"><Plus className="h-4 w-4" /> {t("ecosystem.tickets_create_event")}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2 min-w-0">
      <Label>{fieldLabel}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-auto min-h-10 w-full max-w-full [&>span]:line-clamp-2 [&>span]:text-left">
          <SelectValue placeholder={t("ecosystem.tickets_choose_event")} />
        </SelectTrigger>
        <SelectContent className="max-w-[min(100vw-2rem,28rem)]">
          {events.map((e) => (
            <SelectItem key={e.id} value={e.id} className="whitespace-normal">
              <span className="line-clamp-2 text-left">
                {e.title}, {formatDate(e.startDate)}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
