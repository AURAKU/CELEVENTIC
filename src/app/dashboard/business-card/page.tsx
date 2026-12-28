import { DigitalCardStudioClient } from "@/components/digital-business-card/digital-card-studio-client";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export const metadata = {
  title: "CeleYou · Celeventic",
  description: "Design your living CeleYou. Share with Smart QR, NFC, CelePalm, Wallet, or link.",
};

export default function DigitalBusinessCardDashboardPage() {
  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-4 py-5 sm:py-8">
      <AppFamilyNav family="identity" />
      <DigitalCardStudioClient />
    </div>
  );
}
