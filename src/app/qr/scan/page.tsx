import { redirect } from "next/navigation";

/**
 * Universal scanner entry — must not compete with /qr/[token] admission resolution.
 */
export default function QrUniversalScanEntryPage() {
  redirect("/dashboard/scan");
}