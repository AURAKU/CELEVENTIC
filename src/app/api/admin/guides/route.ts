import { NextResponse } from "next/server";
import { ADMIN_TABLE_LIMIT } from "@/lib/pagination";
import { requireAdminSession } from "@/lib/require-admin";
import {
  createAdminGuide,
  listAdminGuides,
  seedCeleventicGuides,
} from "@/services/celeventic-guide/guide.service";

export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const searchParams = new URL(req.url).searchParams;
  const page = Number(searchParams.get("page") ?? 1);
  const limit = Number(searchParams.get("limit") ?? ADMIN_TABLE_LIMIT);
  const q = searchParams.get("q") ?? "";
  const filters = {
    status: searchParams.get("status"),
    role: searchParams.get("role"),
    category: searchParams.get("category"),
  };
  const filtered = Boolean(filters.status || filters.role || filters.category);
  let data = await listAdminGuides(page, limit, q, filters);
  if (data.total === 0 && q.trim() === "" && !filtered) {
    await seedCeleventicGuides();
    data = await listAdminGuides(page, limit, q, filters);
  }
  return NextResponse.json({
    page: data.page,
    pages: data.pages,
    total: data.total,
    limit: data.limit,
    items: data.items,
  });
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (body?.action === "seed") {
    const result = await seedCeleventicGuides({ forceUpdate: !!body.forceUpdate });
    return NextResponse.json(result);
  }
  try {
    const guide = await createAdminGuide(body);
    return NextResponse.json({ guide }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 400 });
  }
}
