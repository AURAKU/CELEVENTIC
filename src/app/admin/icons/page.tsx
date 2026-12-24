import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/require-admin";
import { CELEVENTIC_ICON_IDS, CELEVENTIC_ICONS } from "@/lib/icons/registry";
import { CeleventicIcon } from "@/components/icons/celeventic-icon";

export const dynamic = "force-dynamic";

export default async function AdminIconsPage() {
  const session = await requireAdminSession();
  if (!session?.user?.id) redirect("/dashboard?error=admin_forbidden");

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Product icons</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-700">
          Original Celeventic silhouettes from the centralized registry. Download SVG for light,
          dark, and monochrome use. These files do not claim trademark registration.
        </p>
      </header>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {CELEVENTIC_ICON_IDS.map((id) => {
          const icon = CELEVENTIC_ICONS[id];
          return (
            <li key={id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <CeleventicIcon id={id} size={32} title={icon.en} />
              <p className="mt-2 text-sm font-medium text-slate-900">{icon.en}</p>
              <p className="text-xs text-slate-600">{id}</p>
              <a
                className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[#0B8A83]"
                href={`/api/admin/icons/${id}?variant=duotone&size=32`}
              >
                Download SVG
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
