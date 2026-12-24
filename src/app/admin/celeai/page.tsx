import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/require-admin";
import { listCeleAiTools } from "@/lib/celeai/action-registry";

export const dynamic = "force-dynamic";

export default async function AdminCeleAiPage() {
  const session = await requireAdminSession();
  if (!session?.user?.id) redirect("/dashboard?error=admin_forbidden");
  const tools = listCeleAiTools();

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">CeleAI operations</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-700">
          Local deterministic commands are available. Paid remote models, wake-word listening, and
          background recording are not configured.
        </p>
      </header>
      <ul className="grid gap-3 sm:grid-cols-3">
        <li className="rounded-xl border border-slate-200 bg-white p-4 text-sm">Remote model: not configured</li>
        <li className="rounded-xl border border-slate-200 bg-white p-4 text-sm">Voice provider: browser only</li>
        <li className="rounded-xl border border-slate-200 bg-white p-4 text-sm">Wake word: unavailable</li>
      </ul>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-[640px] w-full text-left text-sm" data-responsive="cards">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="px-3 py-2">Tool</th>
              <th className="px-3 py-2">Risk</th>
              <th className="px-3 py-2">Approval</th>
              <th className="px-3 py-2">Backing service</th>
            </tr>
          </thead>
          <tbody>
            {tools.map((tool) => (
              <tr key={tool.toolId} className="border-b border-slate-100">
                <td className="px-3 py-2">{tool.toolId}</td>
                <td className="px-3 py-2">{tool.riskLevel}</td>
                <td className="px-3 py-2">{tool.requiresExplicitUserApproval ? "Required" : "Not required"}</td>
                <td className="px-3 py-2">{tool.backingDomainService}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
