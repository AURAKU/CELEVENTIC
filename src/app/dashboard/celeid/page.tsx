import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { resolveCeleYouDashboardPath } from "@/lib/ecosystem/product-boundaries";

export const dynamic = "force-dynamic";

/**
 * Legacy CeleID root. Customer-facing identity lives in CeleYou.
 * Nested /dashboard/celeid/celepalm stays on its own route.
 */
export default async function CeleIdLegacyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) query.append(key, item);
  }
  const qs = query.toString();
  const target = resolveCeleYouDashboardPath(`/dashboard/celeid${qs ? `?${qs}` : ""}`);
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent(target)}`);
  }
  redirect(target);
}
