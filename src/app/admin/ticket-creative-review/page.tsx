import { TicketCreativeReviewClient } from "@/components/ticketing-studio/ticket-creative-review-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Atelier creative review · Celeventic Admin",
  description: "Founder creative review board for Atelier flagship ticket designs. Demonstration credentials only.",
  robots: { index: false, follow: false },
};

/**
 * Production-safe creative review (admin-gated via /admin layout).
 * Prefer this over /dev/ticket-preview-review which 404s under next start.
 */
export default function TicketCreativeReviewPage() {
  return <TicketCreativeReviewClient />;
}
