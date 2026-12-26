import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getGrowthIntegrationStatuses, merchantCenterPrepared } from "@/lib/seo/growth-integrations";
import { auditAppRouteMetadata } from "@/lib/seo/metadata-audit";
import { SEO_HOME_TITLE, SEO_HOME_DESCRIPTION } from "@/lib/seo/constants";

export const metadata = {
  title: "Growth intelligence",
  robots: { index: false, follow: false },
};

const STATE_LABEL: Record<string, string> = {
  not_configured: "Not connected",
  partial: "Partially configured",
  configured: "Configured",
};

export default function AdminGrowthPage() {
  const integrations = getGrowthIntegrationStatuses();
  const merchant = merchantCenterPrepared();
  const findings = auditAppRouteMetadata();

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#0B8A83]">Organic growth</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-slate-900">Growth intelligence</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Honest integration status for search and analytics. This panel does not invent traffic, rankings, or Merchant
          Center performance.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Homepage search identity (draft preview)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            <span className="font-medium text-slate-700">Title:</span> {SEO_HOME_TITLE}
          </p>
          <p>
            <span className="font-medium text-slate-700">Description:</span> {SEO_HOME_DESCRIPTION}
          </p>
          <p className="text-xs text-slate-500">
            Published via Next.js metadata on `/` — not auto-applied to security-sensitive routes.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Search & analytics integrations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {integrations.map((item) => (
            <div key={item.id} className="flex flex-wrap items-start justify-between gap-2 border-b pb-4 last:border-0">
              <div>
                <p className="font-medium text-slate-900">{item.label}</p>
                <p className="mt-1 text-xs text-slate-500">{item.notes}</p>
                <p className="mt-1 font-mono text-[10px] text-slate-400">{item.envKeys.join(", ")}</p>
              </div>
              <Badge variant={item.state === "configured" ? "default" : "secondary"}>
                {STATE_LABEL[item.state] ?? item.state}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Google Merchant Center</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-slate-700 space-y-2">
          <p>Feed builder: {merchant.feedBuilderImplemented ? "Implemented in-repo" : "Missing"}</p>
          <p>Live feed connection: {merchant.liveFeedConnected ? "Env present" : "Not connected"}</p>
          <p className="text-xs text-slate-500">Product pages use real stock/price at checkout — feed submission awaits credentials.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Metadata audit (repository scan)</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-600 mb-4">{findings.length} finding(s) on high-traffic public routes.</p>
          <ul className="space-y-3 text-sm">
            {findings.map((f) => (
              <li key={f.route} className="rounded-lg border p-3">
                <p className="font-mono text-xs text-[#0B8A83]">{f.route}</p>
                <p className="mt-1 text-slate-700">{f.detail}</p>
                <Badge variant="outline" className="mt-2">
                  {f.issue}
                </Badge>
              </li>
            ))}
          </ul>
          {findings.length === 0 ? (
            <p className="text-sm text-slate-500">No issues detected on the audited route list.</p>
          ) : null}
        </CardContent>
      </Card>

      <p className="text-xs text-slate-500">
        API: <Link href="/api/admin/growth" className="text-[#0B8A83] hover:underline">/api/admin/growth</Link> (admin session
        required). Corporate identity (founder, press kit, honesty flags):{" "}
        <Link href="/admin/corporate-identity" className="text-[#0B8A83] hover:underline">
          /admin/corporate-identity
        </Link>
        . Configure env placeholders in <code className="text-[10px]">.env.example</code>.
      </p>
    </div>
  );
}