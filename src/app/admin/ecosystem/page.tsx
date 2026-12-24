import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/require-admin";
import { ECOSYSTEM_CAPABILITIES, capabilityLaneLabel } from "@/lib/ecosystem/capability-matrix";

export const dynamic = "force-dynamic";

export default async function AdminEcosystemCapabilitiesPage() {
  const session = await requireAdminSession();
  if (!session?.user?.id) redirect("/dashboard?error=admin_forbidden");

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Ecosystem capabilities</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-700">
          Configured is not operational. Hardware networks, palm matching, and live stored-value stay blocked until
          certified providers and founder approval exist.
        </p>
      </header>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-[640px] w-full text-left text-sm" data-responsive="cards">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
            <tr>
              <th className="px-3 py-2">Product</th>
              <th className="px-3 py-2">Capability</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Web</th>
              <th className="px-3 py-2">Note</th>
            </tr>
          </thead>
          <tbody>
            {ECOSYSTEM_CAPABILITIES.map((row) => (
              <tr key={row.id} className="border-b border-slate-100">
                <td className="px-3 py-2 font-medium text-slate-900">{row.product}</td>
                <td className="px-3 py-2 text-slate-800">{row.name}</td>
                <td className="px-3 py-2 text-slate-800">{capabilityLaneLabel(row.lane)}</td>
                <td className="px-3 py-2 text-slate-800">{row.web ? "Yes" : "No"}</td>
                <td className="px-3 py-2 text-slate-700">{row.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
