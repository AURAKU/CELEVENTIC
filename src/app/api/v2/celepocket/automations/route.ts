import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  getAutomationStore,
  runOrganizerEventsToCalendar,
  setAutomation,
} from "@/services/celepocket/automations.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const items = getAutomationStore()
    .read()
    .filter((row) => row.userId === session.user.id);
  return NextResponse.json({ success: true, data: { items } });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as {
    enabled?: boolean;
    run?: boolean;
  } | null;
  const store = getAutomationStore();
  if (typeof body?.enabled === "boolean") {
    const record = setAutomation(session.user.id, "organizer_events_to_calendar", body.enabled, store);
    return NextResponse.json({ success: true, data: record });
  }
  if (body?.run === true) {
    const result = await runOrganizerEventsToCalendar(session.user.id, store);
    return NextResponse.json({ success: true, data: result });
  }
  return NextResponse.json({ error: "Provide enabled or run." }, { status: 400 });
}
