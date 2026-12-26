import { CeleMarketDiscoveryClient } from "@/components/celemarket/discovery-client";

export const metadata = {
  title: "CeleMarket — Shop, Hire & Event Commerce",
  description: "Shop, book, reserve, hire, wholesale, group buy, and rent on CeleMarket.",
};

export default async function CeleMarketPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const sp = await searchParams;
  return <CeleMarketDiscoveryClient initialMode={sp.mode} />;
}
