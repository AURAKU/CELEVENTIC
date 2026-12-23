import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { CatalogManagerClient } from "./catalog-manager-client";

export const dynamic = "force-dynamic";

export default async function MerchantCatalogPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/commerce/catalog");
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">COM-2</p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Product catalog</h1>
        <p className="text-sm text-slate-600">
          Retail SKUs are separate from CeleYou hardware production. Upload media via platform
          uploads — paste resulting URLs below until the cropper control is wired in UI.
        </p>
      </div>
      <CatalogManagerClient />
    </div>
  );
}
