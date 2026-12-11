import { notFound } from "next/navigation";
import { IconShowcase } from "@/components/icons/icon-showcase";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export const dynamic = "force-dynamic";

export default function IconSystemDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <DashboardShell unifiedNav>
      <IconShowcase />
    </DashboardShell>
  );
}
