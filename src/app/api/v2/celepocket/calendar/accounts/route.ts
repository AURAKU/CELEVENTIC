import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { celePocketCalendarService } from "@/services/celepocket/calendar.service";

export const dynamic = "force-dynamic";

/** Lists LOCAL + disconnected provider stubs — never fabricates CONNECTED Google/Microsoft. */
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await celePocketCalendarService.listProviderAccounts(session.user.id);
  return NextResponse.json({
    success: true,
    data: {
      accounts: data,
      note: "External providers require authorized OAuth — CONNECTED only for LOCAL until then",
    },
  });
}
