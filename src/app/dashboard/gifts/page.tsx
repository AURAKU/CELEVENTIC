import { GiftWalletClient } from "@/components/gifts/gift-wallet-client";
import { dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export async function generateMetadata() {
  return dashboardPageMetadata("dashboard.giftw_title", "dashboard.giftw_lede");
}

export default function GiftsPage() {
  return (
    <div className="space-y-4">
      <AppFamilyNav family="finance" />
      <GiftWalletClient />
    </div>
  );
}
