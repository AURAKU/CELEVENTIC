import { Suspense } from "react";
import { CeleYouHardwareOrderTrackClient } from "@/components/celeyou-hardware/order-track-client";

export default async function CeleYouShopOrderPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  return (
    <Suspense fallback={<p className="p-8 text-sm">…</p>}>
      <CeleYouHardwareOrderTrackClient reference={reference} />
    </Suspense>
  );
}
