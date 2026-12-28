import { MemoryHubClient } from "@/components/memory/memory-hub-client";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export default function MemoryVaultPage() {
  return (
    <div className="space-y-4">
      <AppFamilyNav family="memories" />
      <MemoryHubClient />
    </div>
  );
}
