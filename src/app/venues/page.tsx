import { redirect } from "next/navigation";

/**
 * Customer /venues alias. Canonical venue discovery stays on the marketplace
 * feed so this route does not become a second catalogue.
 */
export default function PublicVenuesAliasPage() {
  redirect("/marketplace?listing=venues");
}
