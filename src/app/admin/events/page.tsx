import { getSession } from "@/lib/auth";
import type { UserRole } from "@prisma/client";
import { AdminEventsClient } from "./admin-events-client";

export default async function AdminEventsPage() {
  const session = await getSession();
  const actorRole = (session?.user?.role ?? "GUEST") as UserRole;
  return <AdminEventsClient actorRole={actorRole} />;
}
