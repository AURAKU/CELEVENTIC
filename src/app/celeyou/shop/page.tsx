import { CeleYouHardwareShopClient } from "@/components/celeyou-hardware/shop-client";

export const metadata = {
  title: "CeleYou Shop Devices",
  description: "Personalized NFC identity cards and verified CeleYou hardware.",
};

export default function CeleYouShopPage() {
  return <CeleYouHardwareShopClient />;
}
