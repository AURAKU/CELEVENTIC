import { CeleYouHardwarePdpClient } from "@/components/celeyou-hardware/pdp-client";

export default async function CeleYouShopProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <CeleYouHardwarePdpClient slug={slug} />;
}
