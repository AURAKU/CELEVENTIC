import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { autonomyPublicBody } from "@/lib/celepocket/autonomy-contract";
import { refuseCelePocketExternalTool } from "@/services/celepocket/preferences";

export const dynamic = "force-dynamic";

/**
 * Signed-in external tool attempt. The only outcome is refused.
 * This route does not call a model or a provider and does not require an event.
 */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json(autonomyPublicBody({ error: "Unauthorized", logged: false }), {
      status: 401,
    });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json(
      autonomyPublicBody({ error: "Invalid JSON", logged: false }),
      { status: 400 }
    );
  }

  const result = await refuseCelePocketExternalTool(session.user.id, json);
  return NextResponse.json(result.body, { status: result.ok ? 200 : 400 });
}
