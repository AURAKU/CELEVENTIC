import { CeleYouHardwareSavedClient } from "@/components/celeyou-hardware/saved-client";

export const metadata = {
  title: "Saved CeleYou devices",
  description: "Saved official CeleYou hardware. Stock is shown only from recorded inventory.",
};

export default function CeleYouShopSavedPage() {
  return <CeleYouHardwareSavedClient />;
}
