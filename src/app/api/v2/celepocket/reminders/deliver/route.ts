import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { deliverDueCelePocketReminders } from "@/services/celepocket/reminder-delivery.service";

export const dynamic = "force-dynamic";

/** Signed-in delivery of due local reminders into the in-app notification inbox. */
export async function POST() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await deliverDueCelePocketReminders(session.user.id);
  return NextResponse.json({ success: true, data });
}
