import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { HeaderShell } from "@/components/layout/header-shell";
import { Footer } from "@/components/layout/footer";
import { UniversalScannerClient } from "@/components/ecosystem/universal-scanner-client";

export const dynamic = "force-dynamic";

/**
 * Universal scanner entry — must not compete with /qr/[token] admission resolution.
 * Guests sign in to scan; resolve API requires an authenticated session.
 */
export default async function QrUniversalScanEntryPage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/auth/login?callbackUrl=%2Fqr%2Fscan");
  }

  return (
    <>
      <HeaderShell />
      <main className="min-h-app-viewport bg-mesh pb-24 md:pb-28">
        <UniversalScannerClient />
      </main>
      <Footer />
    </>
  );
}