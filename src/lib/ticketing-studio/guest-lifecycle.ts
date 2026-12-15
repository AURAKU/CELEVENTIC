/**
 * Display-only lifecycle presentation for guest tickets.
 * Backend admission eligibility remains authoritative — UI never grants entry.
 */

export type TicketLifecycleState =
  | "upcoming"
  | "valid"
  | "admitted"
  | "expired"
  | "cancelled"
  | "refunded"
  | "revoked"
  | "transferred"
  | "demo";

export type LifecyclePresentation = {
  state: TicketLifecycleState;
  label: { en: string; fr: string; zh: string };
  tone: "neutral" | "positive" | "warning" | "danger" | "demo";
  keepsakeAllowed: boolean;
  admissionHint: { en: string; fr: string; zh: string };
};

const TABLE: Record<TicketLifecycleState, LifecyclePresentation> = {
  upcoming: {
    state: "upcoming",
    label: { en: "Upcoming", fr: "À venir", zh: "即将开始" },
    tone: "neutral",
    keepsakeAllowed: false,
    admissionHint: {
      en: "Valid for entry when the event opens. Present the QR at the gate.",
      fr: "Valide à l'ouverture. Présentez le QR à l'entrée.",
      zh: "活动开放后有效。请在入口出示二维码。",
    },
  },
  valid: {
    state: "valid",
    label: { en: "Valid", fr: "Valide", zh: "有效" },
    tone: "positive",
    keepsakeAllowed: false,
    admissionHint: {
      en: "Ready for admission. Show the QR immediately — no need to wait for animations.",
      fr: "Prêt pour l'admission. Montrez le QR immédiatement — sans attendre l'animation.",
      zh: "可入场。请立即出示二维码，无需等待动画。",
    },
  },
  admitted: {
    state: "admitted",
    label: { en: "Admitted", fr: "Admis", zh: "已入场" },
    tone: "positive",
    keepsakeAllowed: true,
    admissionHint: {
      en: "This credential was already scanned. Re-entry follows event policy.",
      fr: "Ce titre a déjà été scanné. La réentrée suit la politique de l'événement.",
      zh: "此凭证已扫描。是否可再次入场取决于活动政策。",
    },
  },
  expired: {
    state: "expired",
    label: { en: "Expired", fr: "Expiré", zh: "已过期" },
    tone: "warning",
    keepsakeAllowed: true,
    admissionHint: {
      en: "Keepsake only — this credential cannot authorize entry.",
      fr: "Souvenir uniquement — ce titre ne peut plus autoriser l'entrée.",
      zh: "仅作纪念 — 此凭证不能用于入场。",
    },
  },
  cancelled: {
    state: "cancelled",
    label: { en: "Cancelled", fr: "Annulé", zh: "已取消" },
    tone: "danger",
    keepsakeAllowed: false,
    admissionHint: {
      en: "Cancelled. Not valid for admission.",
      fr: "Annulé. Non valide pour l'admission.",
      zh: "已取消。不可用于入场。",
    },
  },
  refunded: {
    state: "refunded",
    label: { en: "Refunded", fr: "Remboursé", zh: "已退款" },
    tone: "danger",
    keepsakeAllowed: false,
    admissionHint: {
      en: "Refunded. Not valid for admission.",
      fr: "Remboursé. Non valide pour l'admission.",
      zh: "已退款。不可用于入场。",
    },
  },
  revoked: {
    state: "revoked",
    label: { en: "Revoked", fr: "Révoqué", zh: "已吊销" },
    tone: "danger",
    keepsakeAllowed: false,
    admissionHint: {
      en: "Revoked. Gate systems will reject this credential.",
      fr: "Révoqué. Les contrôles d'entrée rejetteront ce titre.",
      zh: "已吊销。入场系统将拒绝此凭证。",
    },
  },
  transferred: {
    state: "transferred",
    label: { en: "Transferred", fr: "Transféré", zh: "已转让" },
    tone: "warning",
    keepsakeAllowed: false,
    admissionHint: {
      en: "Ownership moved. This view is informational only.",
      fr: "Propriété transférée. Cet affichage est informatif uniquement.",
      zh: "所有权已转移。此视图仅供参考。",
    },
  },
  demo: {
    state: "demo",
    label: { en: "Demonstration only", fr: "Démonstration uniquement", zh: "仅供演示" },
    tone: "demo",
    keepsakeAllowed: false,
    admissionHint: {
      en: "Sample credential — never accepted for real admission.",
      fr: "Identifiant d'échantillon — jamais accepté pour une vraie admission.",
      zh: "示例凭证 — 绝不能用于真实入场。",
    },
  },
};

export function lifecycleFromOrder(input: {
  orderStatus?: string | null;
  admitted?: boolean;
  startsAt?: string | Date | null;
  demo?: boolean;
}): LifecyclePresentation {
  if (input.demo) return TABLE.demo;
  const status = (input.orderStatus ?? "").toUpperCase();
  if (status === "REFUNDED") return TABLE.refunded;
  if (status === "CANCELLED" || status === "CANCELED") return TABLE.cancelled;
  if (status === "REVOKED") return TABLE.revoked;
  if (status === "TRANSFERRED") return TABLE.transferred;
  if (input.admitted || status === "USED") return TABLE.admitted;
  const start = input.startsAt ? new Date(input.startsAt).getTime() : NaN;
  if (Number.isFinite(start) && start < Date.now() - 12 * 60 * 60 * 1000) return TABLE.expired;
  if (status === "PAID" || status === "CONFIRMED") {
    if (Number.isFinite(start) && start - Date.now() > 6 * 60 * 60 * 1000) return TABLE.upcoming;
    return TABLE.valid;
  }
  if (status === "PENDING") return TABLE.upcoming;
  return TABLE.upcoming;
}

export function lifecycleLabel(row: LifecyclePresentation, locale: string): string {
  if (locale.startsWith("fr")) return row.label.fr;
  if (locale.startsWith("zh")) return row.label.zh;
  return row.label.en;
}

export function lifecycleHint(row: LifecyclePresentation, locale: string): string {
  if (locale.startsWith("fr")) return row.admissionHint.fr;
  if (locale.startsWith("zh")) return row.admissionHint.zh;
  return row.admissionHint.en;
}

export function formatCountdown(startsAt: string | Date | null | undefined, now = Date.now()): string | null {
  if (!startsAt) return null;
  const target = new Date(startsAt).getTime();
  if (!Number.isFinite(target)) return null;
  const delta = target - now;
  if (delta <= 0) return null;
  const hours = Math.floor(delta / 3_600_000);
  const days = Math.floor(hours / 24);
  if (days >= 2) return `${days}d`;
  if (hours >= 1) return `${hours}h`;
  const minutes = Math.max(1, Math.floor(delta / 60_000));
  return `${minutes}m`;
}
