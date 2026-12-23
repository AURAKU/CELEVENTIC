import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { clampPage } from "@/lib/pagination";
import { listTrustedDevices, revokeTrustedDevice } from "@/lib/authorization/devices";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const page = clampPage(Number(url.searchParams.get("page") || "1"));
  const limit = 20;
  const { total, items } = await listTrustedDevices(session.user.id, page, limit);
  const pages = Math.max(1, Math.ceil(total / limit));
  return NextResponse.json({
    success: true,
    data: {
      items: items.map((item) => ({
        ...item,
        lastSeenAt: item.lastSeenAt.toISOString(),
        createdAt: item.createdAt.toISOString(),
      })),
      page,
      pages,
      total,
      hasMore: page < pages,
    },
  });
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Device id required" }, { status: 400 });
  try {
    await revokeTrustedDevice(session.user.id, id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not revoke device" },
      { status: 400 }
    );
  }
}
