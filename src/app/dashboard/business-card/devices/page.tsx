import { CeleYouHardwareDevicesClient } from "@/components/celeyou-hardware/devices-client";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export const metadata = {
  title: "CeleYou devices",
};

export default function CeleYouDevicesPage() {
  return (
    <div className="space-y-4">
      <AppFamilyNav family="identity" />
      <CeleYouHardwareDevicesClient />
    </div>
  );
}
