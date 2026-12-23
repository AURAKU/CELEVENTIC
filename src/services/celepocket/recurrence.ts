/**
 * Durable recurrence config for CelePocket CP-3.
 * Not a full RFC5545 engine — validated lightweight schedules only.
 */
export type RecurrenceFrequency = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

export interface CelePocketRecurrence {
  frequency: RecurrenceFrequency;
  interval: number;
  /** 0=Sun … 6=Sat when frequency is WEEKLY */
  byWeekday?: number[];
  until?: string | null;
}

export function parseRecurrenceJson(raw: string | null | undefined): CelePocketRecurrence | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CelePocketRecurrence>;
    if (!parsed.frequency) return null;
    if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(parsed.frequency)) {
      throw new Error("Invalid recurrence frequency");
    }
    const interval = Number(parsed.interval ?? 1);
    if (!Number.isInteger(interval) || interval < 1 || interval > 365) {
      throw new Error("Recurrence interval must be 1–365");
    }
    return {
      frequency: parsed.frequency,
      interval,
      byWeekday: Array.isArray(parsed.byWeekday)
        ? parsed.byWeekday.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        : undefined,
      until: parsed.until ?? null,
    };
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("Invalid")) throw e;
    if (e instanceof Error && e.message.startsWith("Recurrence")) throw e;
    throw new Error("Invalid recurrenceJson");
  }
}

export function serializeRecurrence(r: CelePocketRecurrence): string {
  return JSON.stringify(r);
}
