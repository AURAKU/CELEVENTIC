import { EVENT_TYPES } from "@/lib/constants";

/** One-tap types kept on the compact public board. Remaining types live in More. */
export const PUBLIC_EVENT_PRIMARY_TYPE_VALUES = ["WEDDING", "FUNERAL", "BIRTHDAY"] as const;

const PRIMARY_SET = new Set<string>(PUBLIC_EVENT_PRIMARY_TYPE_VALUES);

export function isPublicEventPrimaryType(value: string): boolean {
  return PRIMARY_SET.has(value);
}

export function publicEventPrimaryTypes() {
  return EVENT_TYPES.filter((item) => PRIMARY_SET.has(item.value));
}

export function publicEventOverflowTypes() {
  return EVENT_TYPES.filter((item) => !PRIMARY_SET.has(item.value));
}

export function isPublicEventOverflowType(value: string): boolean {
  return Boolean(value) && EVENT_TYPES.some((item) => item.value === value) && !PRIMARY_SET.has(value);
}
