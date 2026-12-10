import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CelePocketGatedNotice } from "@/components/celepocket/celepocket-product-mark";
import { CelePocketOnboardingClient } from "./celepocket-onboarding-client";

export const dynamic = "force-dynamic";

/**
 * CelePocket CP-1–3 — identity, memory/privacy, and personal tasks (preview-gated).
 * No autonomous tool execution. Preview flag required.
 */
export default async function CelePocketPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/celepocket");

  if (!isEcosystemFeatureEnabled("celeaiPreview")) {
    return <CelePocketGatedNotice />;
  }

  return <CelePocketOnboardingClient />;
}
