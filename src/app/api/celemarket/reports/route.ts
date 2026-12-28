import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { withCeleMarketStore } from "@/lib/celemarket/store";
import { audit, createReport } from "@/lib/celemarket/domain";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  targetKind: z.enum(["listing", "merchant", "vendor", "review", "message"]),
  targetId: z.string().min(1).max(80),
  reason: z.string().min(8).max(1000),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limited = await rateLimit(`celemarket:report:${session.user.id}`, 10, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many reports. Wait a moment and try again." }, { status: 429 });
  }
  try {
    const body = schema.parse(await req.json());
    const report = await withCeleMarketStore((store) => {
      const data = store.read();
      const created = createReport(data, {
        reporterUserId: session.user.id,
        targetKind: body.targetKind,
        targetId: body.targetId,
        reason: body.reason,
      });
      audit(data, session.user.id, "trust.report", created.id);
      store.write(data);
      return created;
    });
    return NextResponse.json({ success: true, data: report });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Report failed" },
      { status: 400 }
    );
  }
}
