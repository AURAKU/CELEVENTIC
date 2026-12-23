import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  readCelePocketPreferences,
  readCelePocketRefusalState,
  replaceCelePocketPreferences,
} from "@/services/celepocket/preferences";

export const dynamic = "force-dynamic";

/**
 * Signed-in preference row. PUT replaces the caller's row.
 * It does not enable celeaiPreview, a voice model, or an external tool.
 */
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [data, refusal] = await Promise.all([
    readCelePocketPreferences(session.user.id),
    readCelePocketRefusalState(session.user.id),
  ]);
  return NextResponse.json({ success: true, data, refusal });
}

export async function PUT(req: Request) {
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

  const result = await replaceCelePocketPreferences(session.user.id, json);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  const refusal = await readCelePocketRefusalState(session.user.id);
  return NextResponse.json({
    success: true,
    data: result.data,
    refusal,
    enabledByThisRequest: result.enabledByThisRequest,
  });
}
