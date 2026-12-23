"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HeartIcon,
  InviteIcon,
  PeopleIcon,
  SeatingIcon,
  ClockIcon,
  VendorsIcon,
  GiftIcon,
  ScanIcon,
  MemoryIcon,
  InspirationIcon,
  MessagesIcon,
  WalletIcon,
  BloomIcon,
  VideoIcon,
  ArchiveIcon,
  EventsIcon,
  TicketingIcon,
  SwatchIcon,
  WorkspaceIcon,
  AnalyticsIcon,
  MusicIcon,
  LayersIcon,
  MicIcon,
  PassIcon,
  StarIcon,
  VenuesIcon,
  FindIcon,
  HelpIcon,
  LockIcon,
} from "@/components/icons/shell-icon";
import { cn } from "@/lib/utils";
import type { WorkspaceNavItem } from "@/hooks/use-event-workspace";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Heart: HeartIcon,
  Mail: InviteIcon,
  Users: PeopleIcon,
  Armchair: SeatingIcon,
  Clock: ClockIcon,
  Store: VendorsIcon,
  Gift: GiftIcon,
  QrCode: ScanIcon,
  Image: MemoryIcon,
  Sparkles: InspirationIcon,
  MessageSquare: MessagesIcon,
  Wallet: WalletIcon,
  UsersRound: PeopleIcon,
  Flower2: BloomIcon,
  Video: VideoIcon,
  Archive: ArchiveIcon,
  Cake: EventsIcon,
  Ticket: TicketingIcon,
  Palette: SwatchIcon,
  Presentation: WorkspaceIcon,
  UserPlus: PeopleIcon,
  Calendar: EventsIcon,
  BarChart3: AnalyticsIcon,
  Music: MusicIcon,
  Layers: LayersIcon,
  Mic: MicIcon,
  BadgeCheck: PassIcon,
  Star: StarIcon,
  Tent: VenuesIcon,
  Map: FindIcon,
  LayoutDashboard: WorkspaceIcon,
  BookOpen: HelpIcon,
};

interface EventWorkspaceNavProps {
  items: WorkspaceNavItem[];
  eventTitle?: string;
  eventType?: string;
}

export function EventWorkspaceNav({ items, eventTitle, eventType }: EventWorkspaceNavProps) {
  const pathname = usePathname();

  function isActive(href: string) {
    const [path] = href.split("?");
    return pathname === path || pathname.startsWith(path + "/");
  }

  return (
    <div className="space-y-3">
      <div className="px-3 py-2 rounded-xl bg-white/10 border border-white/10">
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Event</p>
        <p className="text-sm font-semibold text-white truncate mt-0.5">{eventTitle}</p>
        {eventType && (
          <p className="text-xs text-brand-300 mt-0.5">{eventType.replace(/_/g, " ")}</p>
        )}
      </div>
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = ICON_MAP[item.icon] ?? WorkspaceIcon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.id}
              href={
                item.isLocked
                  ? `/dashboard/settings?tab=billing&upgrade=${encodeURIComponent(item.featureKey ?? item.id)}`
                  : item.href
              }
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                item.isLocked
                  ? "text-slate-500 opacity-80 hover:text-white hover:bg-white/8"
                  : active
                    ? "bg-white/15 text-white shadow-sm ring-1 ring-white/10"
                    : "text-slate-400 hover:text-white hover:bg-white/8"
              )}
              title={
                item.isLocked
                  ? `Upgrade to ${item.requiredPlan ?? "premium"} to unlock. Opens billing`
                  : undefined
              }
            >
              <Icon className={cn("h-4 w-4 shrink-0", active && !item.isLocked && "text-brand-300")} />
              <span className="truncate flex-1">{item.label}</span>
              {item.isLocked && <LockIcon className="h-3 w-3 shrink-0 text-slate-500" />}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
