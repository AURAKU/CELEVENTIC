import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { executeLocalCommand } from "@/services/celepocket/local-command";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  instruction: z.string().min(1).max(500),
  confirm: z.boolean().optional(),
});

/** Signed-in local commands. Mutations run only when confirm is boolean true. */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Instruction must be a short string. confirm must be a boolean." },
      { status: 400 }
    );
  }

  const result = await executeLocalCommand({
    userId: session.user.id,
    instruction: parsed.data.instruction,
    confirm: parsed.data.confirm,
  });
  const ok = result.outcome === "completed" || result.outcome === "preview";
  return NextResponse.json(
    {
      success: ok,
      data: result,
      ...(ok ? {} : { error: "reason" in result ? result.reason : "Command was not run" }),
    },
    { status: result.outcome === "blocked" ? 400 : 200 }
  );
}
