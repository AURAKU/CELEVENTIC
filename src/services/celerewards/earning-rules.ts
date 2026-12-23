/**
 * CeleRewards earning rules.
 * A provisional amount is a record of a candidate. It does not credit points.
 * Only an approved rule may be applied to a completed transaction.
 * No rule here moves GHS or posts to the CeleWallet journal.
 */

export type EarningRuleEvent = "BOOKING_COMPLETED";
export type EarningRuleStatus = "provisional" | "approved";

export interface EarningRule {
  id: string;
  event: EarningRuleEvent;
  points: number;
  status: EarningRuleStatus;
  movesGhs: false;
  note: string;
}

export const EARNING_RULES: readonly EarningRule[] = [
  {
    id: "booking-completed-candidate",
    event: "BOOKING_COMPLETED",
    points: 25,
    status: "provisional",
    movesGhs: false,
    note: "Candidate amount only. Completion does not credit points until this rule is approved.",
  },
];

export function approvedEarningRule(event: EarningRuleEvent): EarningRule | null {
  const rule = EARNING_RULES.find((item) => item.event === event && item.status === "approved");
  if (!rule || rule.points <= 0 || rule.movesGhs !== false) return null;
  return rule;
}
