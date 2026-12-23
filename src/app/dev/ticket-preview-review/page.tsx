import { notFound } from "next/navigation";
import { TicketPreviewReviewClient } from "@/components/ticketing-studio/ticket-preview-review-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Ticket preview review · Celeventic (dev)",
  description: "Founder review board for public, studio guest, and fixture guest ticket presentations.",
  robots: { index: false, follow: false },
};

/**
 * Development-only creative review. Not exposed in production builds.
 * Uses isolated demo credentials — never valid for admission.
 */
export default function TicketPreviewReviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <TicketPreviewReviewClient />;
}
