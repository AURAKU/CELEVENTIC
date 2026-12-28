import { CeleYouHardwareShopClient } from "@/components/celeyou-hardware/shop-client";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export const metadata = {
  title: "CeleYou Shop Devices",
  description: "Personalized NFC identity cards and verified CeleYou hardware.",
};

export default function CeleYouShopPage() {
  return (
    <div className="space-y-4 px-4 py-4">
      <AppFamilyNav family="identity" />
      <CeleYouHardwareShopClient />
    </div>
  );
}
