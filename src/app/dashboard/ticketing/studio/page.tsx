import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { TicketStudioEditor } from "@/components/ticketing-studio/ticket-studio-editor";

export const dynamic = "force-dynamic";

export default async function TicketingStudioPage() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/auth/login?callbackUrl=/dashboard/ticketing/studio");
  }

  return <TicketStudioEditor />;
}
