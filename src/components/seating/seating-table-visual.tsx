"use client";

import { useState, useRef, useEffect } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeSeatingPlanningStatus } from "@/lib/dashboard/organizer-chrome-i18n";
import { CheckCircle2, User, UserPlus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { GuestAssignmentView } from "@/lib/seating/seating-types";
import { computeSeatPositions } from "@/lib/seating/seating-layout";
import {
  normalizeTable,
  tableCaptionValue,
  tableDisplayName,
  tablesMatch,
} from "@/lib/seating/seating-types";
import type { SeatingTableConfig } from "@/lib/seating/seating-types";
import {
  compareGuestsForSeatingAssign,
  seatingPlanningLabel,
  seatingPlanningTone,
} from "@/lib/seating/guest-planning-status";

interface SeatSlotProps {
  seatIndex: number;
  assignment?: GuestAssignmentView;
  interactive?: boolean;
  selected?: boolean;
  highlighted?: boolean;
  onSelect?: () => void;
}

function planningBadgeClass(status?: string | null): string {
  switch (seatingPlanningTone(status)) {
    case "admitted":
      return "bg-emerald-100 text-emerald-800";
    case "accepted":
      return "bg-teal-100 text-teal-800";
    case "opened":
      return "bg-sky-100 text-sky-800";
    case "maybe":
      return "bg-amber-100 text-amber-800";
    case "declined":
      return "bg-slate-100 text-slate-600";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

function seatOccupiedClass(status?: string | null, admitted?: boolean): string {
  if (admitted || status === "CHECKED_IN") {
    return "bg-emerald-500 border-emerald-600 text-white shadow-md shadow-emerald-500/30";
  }
  if (status === "ACCEPTED") {
    return "bg-[#0B8A83] border-[#0B8A83] text-white shadow-md";
  }
  if (status === "OPENED") {
    return "bg-sky-500 border-sky-600 text-white shadow-md";
  }
  return "bg-[#0B8A83]/80 border-[#0B8A83] text-white shadow-md";
}

function SeatSlot({
  seatIndex,
  assignment,
  interactive,
  selected,
  highlighted,
  onSelect,
}: SeatSlotProps) {
  const [pinned, setPinned] = useState(false);
  const showPopup = pinned || selected;
  const occupied = Boolean(assignment);
  const admitted = assignment?.admitted || assignment?.guestStatus === "CHECKED_IN";
  const planningLabel = seatingPlanningLabel(assignment?.guestStatus);

  return (
    <div className="relative">
      <button
        type="button"
        disabled={!interactive}
        onClick={(e) => {
          e.stopPropagation();
          if (interactive) {
            setPinned((p) => !p);
            onSelect?.();
          }
        }}
        onMouseEnter={() => !pinned && interactive && setPinned(true)}
        onMouseLeave={() => !selected && setPinned(false)}
        className={cn(
          "w-9 h-9 sm:w-10 sm:h-10 rounded-full border-2 flex items-center justify-center text-[10px] font-bold transition-all touch-manipulation",
          interactive && "cursor-pointer hover:scale-110 active:scale-95",
          !interactive && "cursor-default",
          highlighted && "ring-2 ring-[#D4A63A] ring-offset-2 scale-110",
          occupied
            ? seatOccupiedClass(assignment?.guestStatus, admitted)
            : "bg-white border-slate-300 text-slate-400 hover:border-[#0B8A83] hover:text-[#0B8A83]",
          selected && !highlighted && "ring-2 ring-[#D4A63A] ring-offset-2"
        )}
        aria-label={
          occupied ? `Seat ${seatIndex}: ${assignment?.guestName}` : `Seat ${seatIndex}: empty`
        }
      >
        {occupied ? (
          <span className="truncate max-w-[2rem] text-[9px]">
            {assignment!.guestName.split(" ")[0]?.slice(0, 3)}
          </span>
        ) : (
          seatIndex
        )}
      </button>

      {(showPopup || selected) && occupied && assignment && (
        <div
          className={cn(
            "absolute z-30 left-1/2 -translate-x-1/2 bottom-full mb-2 w-44 rounded-xl border bg-white shadow-xl p-3 text-left pointer-events-none",
            "animate-in fade-in zoom-in-95 duration-150"
          )}
        >
          <p className="font-semibold text-sm text-slate-900 truncate">{assignment.guestName}</p>
          {assignment.guestEmail && (
            <p className="text-[10px] text-slate-500 truncate">{assignment.guestEmail}</p>
          )}
          <div className="flex flex-wrap gap-1 mt-2">
            <Badge variant="outline" className="text-[9px]">
              Seat {assignment.seatLabel ?? seatIndex}
            </Badge>
            <Badge className={cn("text-[9px] gap-0.5", planningBadgeClass(assignment.guestStatus))}>
              {admitted ? <CheckCircle2 className="h-2.5 w-2.5" /> : null}
              {planningLabel}
            </Badge>
          </div>
        </div>
      )}

      {(showPopup || selected) && !occupied && interactive && (
        <div className="absolute z-30 left-1/2 -translate-x-1/2 bottom-full mb-2 whitespace-nowrap rounded-lg bg-slate-900 text-white text-[10px] px-2 py-1 pointer-events-none">
          Tap to assign guest
        </div>
      )}
    </div>
  );
}

interface SeatingTableVisualProps {
  table: SeatingTableConfig;
  assignments: GuestAssignmentView[];
  interactive?: boolean;
  selectedSeat?: number | null;
  highlightSeat?: number | null;
  onSeatSelect?: (seatIndex: number) => void;
  className?: string;
}

export function SeatingTableVisual({
  table: rawTable,
  assignments,
  interactive = false,
  selectedSeat,
  highlightSeat,
  onSeatSelect,
  className,
}: SeatingTableVisualProps) {
  const table = normalizeTable(rawTable);
  const seats = computeSeatPositions(table.shape!, table.seatCount!);
  const tableAssignments = assignments.filter((a) => tablesMatch(a.tableNumber, table.label));

  function assignmentForSeat(seatIndex: number): GuestAssignmentView | undefined {
    const label = String(seatIndex);
    const exact = tableAssignments.find(
      (a) => a.seatLabel?.trim() === label || a.seatLabel?.trim() === `Seat ${label}`
    );
    if (exact) return exact;
    if (tableAssignments.length === 1 && !tableAssignments[0].seatLabel) {
      return seatIndex === 1 ? tableAssignments[0] : undefined;
    }
    return undefined;
  }

  const shapeClasses = {
    round: "rounded-full w-24 h-24 sm:w-28 sm:h-28",
    square: "rounded-xl w-24 h-24 sm:w-28 sm:h-28",
    rectangle: "rounded-xl w-32 h-20 sm:w-36 sm:h-24",
  };

  const filled = tableAssignments.length;
  const capacity = table.seatCount ?? 8;

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <div className="text-center space-y-0.5">
        <p className="font-semibold text-sm text-slate-900">{tableDisplayName(table.label)}</p>
        {table.zone && (
          <p className="text-[10px] text-slate-500 uppercase tracking-wide">{table.zone}</p>
        )}
        <p className="text-[10px] text-slate-400">
          {filled}/{capacity} seated · {table.shape}
        </p>
      </div>

      <div className="relative w-48 h-48 sm:w-52 sm:h-52 flex items-center justify-center">
        <div
          className={cn(
            "absolute z-0 flex items-center justify-center border-2 border-[#D4A63A]/50 bg-gradient-to-br from-amber-50 to-white shadow-inner",
            shapeClasses[table.shape!]
          )}
        >
          <span className="font-display text-lg text-[#0B8A83] font-bold text-center px-1 leading-tight">
            {tableCaptionValue(table.label)}
          </span>
        </div>

        {seats.map((seat) => (
          <div
            key={seat.index}
            className="absolute z-10"
            style={{
              left: `calc(50% + ${seat.offsetX * 0.85}px)`,
              top: `calc(50% + ${seat.offsetY * 0.85}px)`,
              transform: "translate(-50%, -50%)",
            }}
          >
            <SeatSlot
              seatIndex={seat.index}
              assignment={assignmentForSeat(seat.index)}
              interactive={interactive}
              selected={selectedSeat === seat.index}
              highlighted={highlightSeat === seat.index}
              onSelect={() => onSeatSelect?.(seat.index)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

interface SeatAssignPanelProps {
  tableLabel: string;
  seatIndex: number;
  guests: {
    id: string;
    name: string;
    email: string | null;
    status?: string | null;
    tags?: { id: string; label: string }[];
  }[];
  currentGuestId?: string;
  onAssign: (guestId: string) => void;
  onUnassign: () => void;
  onClose: () => void;
}

export function SeatAssignPanel({
  tableLabel,
  seatIndex,
  guests,
  currentGuestId,
  onAssign,
  onUnassign,
  onClose,
}: SeatAssignPanelProps) {
  const { t } = useLocale();
  const [search, setSearch] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [onClose]);

  const needle = search.trim().toLowerCase();
  const filtered = guests
    .filter(
      (g) =>
        !needle ||
        g.name.toLowerCase().includes(needle) ||
        g.email?.toLowerCase().includes(needle) ||
        g.tags?.some((tag) => tag.label.toLowerCase().includes(needle))
    )
    .slice()
    .sort(compareGuestsForSeatingAssign);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4">
      <div
        ref={panelRef}
        className="w-full max-w-md rounded-2xl bg-white shadow-2xl border overflow-hidden max-h-[80vh] flex flex-col"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50">
          <div>
            <p className="font-semibold text-sm">{tableLabel}</p>
            <p className="text-xs text-slate-500">
              {t("dashboard.asg_seat", { seat: seatIndex })}
            </p>
          </div>
          <Button size="icon" variant="ghost" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {currentGuestId ? (
          <div className="p-4 space-y-3">
            <p className="text-sm text-slate-600">{t("dashboard.asg_assigned")}</p>
            <Button variant="destructive" size="sm" className="w-full" onClick={onUnassign}>
              {t("dashboard.asg_remove")}
            </Button>
          </div>
        ) : (
          <>
            <div className="p-3 border-b">
              <Input
                placeholder={t("dashboard.asg_search")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
            </div>
            <ul className="overflow-y-auto flex-1 p-2 space-y-1">
              {filtered.length === 0 ? (
                <li className="text-center text-sm text-slate-500 py-8">{t("dashboard.asg_none")}</li>
              ) : (
                filtered.map((g) => (
                  <li key={g.id}>
                    <button
                      type="button"
                      className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-brand-50 transition-colors"
                      onClick={() => onAssign(g.id)}
                    >
                      <div className="h-8 w-8 rounded-full bg-[#0B8A83]/10 flex items-center justify-center shrink-0">
                        <User className="h-4 w-4 text-[#0B8A83]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm truncate">{g.name}</p>
                        <p className="text-xs text-slate-500 truncate">{g.email ?? t("dashboard.asg_no_email")}</p>
                        {(g.tags?.length ?? 0) > 0 && (
                          <p className="mt-0.5 truncate text-[10px] text-amber-800/90">
                            {g.tags!.map((tag) => tag.label).join(" · ")}
                          </p>
                        )}
                      </div>
                      <Badge className={cn("text-[9px] shrink-0", planningBadgeClass(g.status))}>
                        {localizeSeatingPlanningStatus(seatingPlanningLabel(g.status), t)}
                      </Badge>
                      <UserPlus className="h-4 w-4 text-slate-400 shrink-0" />
                    </button>
                  </li>
                ))
              )}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
