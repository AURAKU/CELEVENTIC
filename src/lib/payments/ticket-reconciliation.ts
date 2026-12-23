/**
 * A verified provider charge can arrive after the reservation expired or
 * after the last seat was taken. The money is collected. Tickets are not
 * issued. The obligation is a refund review, not another webhook retry.
 */
export function ticketCollectionNeedsReview(message: string): boolean {
  return /reservation has expired/i.test(message) || /not enough tickets available/i.test(message);
}

export const TICKET_REFUND_REVIEW = "refund-required" as const;
