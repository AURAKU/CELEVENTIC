import { requireAdminSession } from "@/lib/require-admin";
import { redirect } from "next/navigation";
import { AdminCorporateIdentityClient } from "@/app/admin/corporate-identity/admin-corporate-identity-client";

export const metadata = {
  title: "Corporate identity",
  robots: { index: false, follow: false },
};

export default async function AdminCorporateIdentityPage() {
  const session = await requireAdminSession();
  if (!session) redirect("/auth/login");

  const isSuperAdmin = session.user.role === "SUPER_ADMIN";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#0B8A83]">SEO & brand authority</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-slate-900">Corporate identity</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Single source of truth for About, leadership, press kit, JSON-LD, and footer attribution. No fabricated
          appointments or parent ownership until confirmation flags are enabled with evidence.
        </p>
      </div>
      <AdminCorporateIdentityClient isSuperAdmin={isSuperAdmin} />
    </div>
  );
}