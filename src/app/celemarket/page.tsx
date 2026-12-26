import { CeleMarketDiscoveryClient } from "@/components/celemarket/discovery-client";

import { buildPublicPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicPageMetadata({
  title: "CeleMarket — Shop, Hire & Event Commerce",
  description: "Shop, book, reserve, hire, wholesale, group buy, and rent on CeleMarket.",
  canonicalPath: "/celemarket",
});

export default async function CeleMarketPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const sp = await searchParams;
  return <CeleMarketDiscoveryClient initialMode={sp.mode} />;
}
