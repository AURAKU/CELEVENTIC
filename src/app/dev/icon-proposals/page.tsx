import { notFound } from "next/navigation";
import { IconProposalReview } from "@/components/icons/icon-proposal-review";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Icon proposals · Celeventic (dev)",
  description: "Founder review board for MemoryBook, CeleFind, CelePalm, Universal Scanner, and CelePocket.",
  robots: { index: false, follow: false },
};

export default function IconProposalsDevPage() {
  // Production builds must not expose this review surface.
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <DashboardShell unifiedNav>
      <IconProposalReview />
    </DashboardShell>
  );
}
