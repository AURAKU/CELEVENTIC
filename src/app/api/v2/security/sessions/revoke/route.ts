import { NextResponse } from "next/server";
import { forceLogoutUser, getSession } from "@/lib/auth";
import { recordSecurityAuditEvent } from "@/lib/authorization/audit";

export async function POST() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await forceLogoutUser(session.user.id);
  await recordSecurityAuditEvent({
    userId: session.user.id,
    kind: "session.revoked_all",
    detail: "All sessions were invalidated.",
  });
  return NextResponse.json({ success: true, data: { revoked: true } });
}
