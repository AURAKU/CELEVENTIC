import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { commerceWishlistService } from "@/services/commerce/wishlist.service";

export const dynamic = "force-dynamic";

export default async function SavedProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/shop/saved");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1"));
  const data = await commerceWishlistService.listSaved(session.user.id, { page });

  return (
    <div className="mx-auto min-h-screen max-w-lg px-4 pb-20 pt-4">
      <Link href="/shop" className="text-xs font-semibold text-teal-700">
        ← Shop
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">Saved products</h1>
      <p className="text-sm text-slate-600">Your wishlist · prices and availability are live.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {data.items.map((i) => (
          <Link
            key={i.savedId}
            href={`/shop/products/${i.product.id}`}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="aspect-square bg-slate-100 dark:bg-slate-800">
              {i.product.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={i.product.imageUrl} alt="" className="h-full w-full object-cover" />
              ) : null}
            </div>
            <div className="p-2.5">
              <p className="line-clamp-2 text-xs font-semibold">{i.product.title}</p>
              <p className="text-sm font-bold text-teal-800">
                {(i.product.priceMinor / 100).toFixed(2)} {i.product.currency}
              </p>
              <p className="text-[10px] text-slate-500">
                {i.product.seller} · {i.product.availability}
              </p>
            </div>
          </Link>
        ))}
      </div>
      {data.items.length === 0 ? (
        <p className="mt-6 text-center text-sm text-slate-500">No saved products yet.</p>
      ) : null}
      {page * data.pageSize < data.total ? (
        <Link
          href={`/shop/saved?page=${page + 1}`}
          className="mt-4 block text-center text-sm font-semibold text-teal-700"
        >
          Next page
        </Link>
      ) : null}
    </div>
  );
}
