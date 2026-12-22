import { GiftWalletClient } from "@/components/gifts/gift-wallet-client";
import { dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";

export async function generateMetadata() {
  return dashboardPageMetadata("dashboard.giftw_title", "dashboard.giftw_lede");
}

export default function GiftsPage() {
  return <GiftWalletClient />;
}
