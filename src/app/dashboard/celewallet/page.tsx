import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { CeleWalletClient } from "@/components/celewallet/celewallet-client";

export const dynamic = "force-dynamic";

export default async function CeleWalletPage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/dashboard/celewallet");
  }

  return (
    <CeleWalletClient
      userId={session.user.id}
      userName={session.user.name ?? "Celeventic Member"}
    />
  );
}
