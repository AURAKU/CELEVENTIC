import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { clampPage } from "@/lib/pagination";
import { listPasskeys, renamePasskey, revokePasskey } from "@/services/auth/webauthn.service";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const page = clampPage(Number(url.searchParams.get("page") || "1"));
  const limit = 20;
  const { total, items } = await listPasskeys(session.user.id, page, limit);
  const pages = Math.max(1, Math.ceil(total / limit));
  return NextResponse.json({
    success: true,
    data: {
      items: items.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
        lastUsedAt: item.lastUsedAt?.toISOString() ?? null,
      })),
      page,
      pages,
      total,
      hasMore: page < pages,
    },
  });
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { id?: string; nickname?: string } | null;
  if (!body?.id || !body.nickname) {
    return NextResponse.json({ error: "Passkey id and name required" }, { status: 400 });
  }
  try {
    await renamePasskey(session.user.id, body.id, body.nickname);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not rename passkey" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Passkey id required" }, { status: 400 });
  try {
    await revokePasskey(session.user.id, id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not revoke passkey" },
      { status: 400 }
    );
  }
}
