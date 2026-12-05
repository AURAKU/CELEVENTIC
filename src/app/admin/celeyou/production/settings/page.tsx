import { redirect } from "next/navigation";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { ProductionSettingsClient } from "@/components/celeyou-production/settings-client";

export const dynamic = "force-dynamic";

export default async function CeleYouProductionSettingsPage() {
  const session = await requireProductionPermission(Permission.PRODUCTION_MANAGE);
  if (!session) redirect("/admin");

  return (
    <ProductionSettingsClient
      simulatorEnabled={process.env.NODE_ENV !== "production"}
      publicHost={process.env.NEXT_PUBLIC_APP_URL || "https://www.celeventic.com"}
      nodeEnv={process.env.NODE_ENV || "development"}
      desktopSigningConfigured={Boolean(
        process.env.CSC_LINK || process.env.APPLE_ID
      )}
    />
  );
}
