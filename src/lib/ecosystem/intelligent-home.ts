/**
 * Intelligent Home Foundation model & helpers (Phase 10.1D).
 *
 * Strict honesty invariant:
 * Never fabricate wallet balances, unread message counts, AI results, or
 * hardware tracking statuses. Every module displays real server-verified data
 * or an explicit feature-gated status badge.
 */

export interface IntelligentHomeUpcomingEvent {
  id: string;
  title: string;
  startDate: string | null;
  status: string;
}

export interface IntelligentHomePrimaryCard {
  id: string;
  slug: string;
  displayName: string;
  publicUrl: string;
}

export interface IntelligentHomeRegisteredAccessory {
  id: string;
  serialNumber: string;
  productClass: string;
  lifecycleStatus: string;
}

export interface IntelligentHomeSummary {
  firstName: string;
  upcomingEvents: readonly IntelligentHomeUpcomingEvent[];
  invitationCount: number;
  ticketOrderCount: number;
  unreadMessageCount: number | null;
  primaryCard: IntelligentHomePrimaryCard | null;
  registeredAccessories: readonly IntelligentHomeRegisteredAccessory[];
}

export interface HomeQuickActionItem {
  id: string;
  label: string;
  description: string;
  href: string;
  category: "core" | "communication" | "identity" | "scanner" | "studio" | "marketplace";
  defaultPinned: boolean;
}

export const INTELLIGENT_HOME_QUICK_ACTIONS: readonly HomeQuickActionItem[] = [
  {
    id: "scan-qr",
    label: "Universal Scan",
    description: "Safely classify & open Celeventic QR codes",
    href: "/dashboard/scan",
    category: "scanner",
    defaultPinned: true,
  },
  {
    id: "celeyou-card",
    label: "Share CeleYou",
    description: "Manage & share your digital identity card",
    href: "/dashboard/business-card",
    category: "identity",
    defaultPinned: true,
  },
  {
    id: "celeme-messages",
    label: "CeleMe",
    description: "Conversations & event messages",
    href: "/dashboard/messages",
    category: "communication",
    defaultPinned: true,
  },
  {
    id: "create-event",
    label: "EventOS",
    description: "Manage events, guests & RSVPs",
    href: "/dashboard/events",
    category: "core",
    defaultPinned: true,
  },
  {
    id: "invitations",
    label: "Invitations",
    description: "Design & send digital invitations",
    href: "/dashboard/invitations",
    category: "studio",
    defaultPinned: false,
  },
  {
    id: "tickets",
    label: "Tickets & Passes",
    description: "Ticket templates, campaigns & CelePass admissions",
    href: "/dashboard/tickets",
    category: "core",
    defaultPinned: false,
  },
  {
    id: "marketplace",
    label: "CeleMarket",
    description: "Shop, book, hire, and open Business Workspace",
    href: "/celemarket",
    category: "marketplace",
    defaultPinned: false,
  },
  {
    id: "studio",
    label: "Design Studio",
    description: "Templates, flyers & creative tools",
    href: "/dashboard/design-studio",
    category: "studio",
    defaultPinned: false,
  },
  {
    id: "memory",
    label: "Memory Vault",
    description: "Galleries, tributes and keepsakes",
    href: "/dashboard/memory",
    category: "core",
    defaultPinned: false,
  },
  {
    id: "rsvp-guests",
    label: "RSVP & Guests",
    description: "Guest lists and response tracking",
    href: "/dashboard/guests?focus=rsvp",
    category: "core",
    defaultPinned: false,
  },
  {
    id: "workspace",
    label: "Event workspace",
    description: "Professional organizer dashboard",
    href: "/dashboard/workspace",
    category: "core",
    defaultPinned: false,
  },
] as const;

export function getTimeOfDayGreeting(hour24: number): string {
  if (hour24 < 12) return "Good morning";
  if (hour24 < 17) return "Good afternoon";
  return "Good evening";
}

export function resolvePinnedQuickActions(
  pinnedIds: readonly string[] | null | undefined
): readonly HomeQuickActionItem[] {
  if (!pinnedIds || pinnedIds.length === 0) {
    return INTELLIGENT_HOME_QUICK_ACTIONS.filter((a) => a.defaultPinned);
  }
  const allowed = new Set(pinnedIds);
  const selected = INTELLIGENT_HOME_QUICK_ACTIONS.filter((a) => allowed.has(a.id));
  return selected.length > 0
    ? selected
    : INTELLIGENT_HOME_QUICK_ACTIONS.filter((a) => a.defaultPinned);
}
