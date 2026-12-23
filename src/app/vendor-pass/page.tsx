import type { Metadata } from "next";
import { VendorPassIndexRecovery } from "@/components/vendor-pass/vendor-pass-recovery";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Vendor Pass",
  robots: { index: false, follow: false },
};

/**
 * Bare /vendor-pass has no token. Show a clear recovery screen instead of a raw 404.
 */
export default function VendorPassIndexPage() {
  return <VendorPassIndexRecovery />;
}
