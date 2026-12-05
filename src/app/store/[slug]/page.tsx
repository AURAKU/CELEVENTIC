import { notFound } from "next/navigation";
import Link from "next/link";
import { commerceMerchantService } from "@/services/commerce/merchant.service";
import { StorefrontClient } from "./storefront-client";

export const dynamic = "force-dynamic";

export default async function PublicStorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = await commerceMerchantService.getPublicStorefront(slug);
  if (!store) notFound();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-lg px-4 pb-16 pt-4">
        <p className="mb-3 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          CeleMarket storefront · COM-1
        </p>
        <StorefrontClient store={store} />
        <p className="mt-6 text-center text-xs text-slate-500">
          Product catalog arrives in COM-2.{" "}
          <Link href="/marketplace" className="font-semibold text-teal-700">
            Browse services marketplace
          </Link>
        </p>
      </div>
    </div>
  );
}
