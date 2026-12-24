import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import {
  CELEVENTIC_ICONS,
  ICON_SIZES,
  renderIconSvg,
  type CeleventicIconId,
  type IconSize,
  type IconVariant,
} from "@/lib/icons/registry";

export const dynamic = "force-dynamic";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await context.params;
  if (!(id in CELEVENTIC_ICONS)) {
    return NextResponse.json({ error: "Unknown icon." }, { status: 404 });
  }
  const url = new URL(req.url);
  const sizeRaw = Number(url.searchParams.get("size") ?? "24");
  const size = (ICON_SIZES as readonly number[]).includes(sizeRaw) ? (sizeRaw as IconSize) : 24;
  const variant = (url.searchParams.get("variant") ?? "duotone") as IconVariant;
  const svg = renderIconSvg(id as CeleventicIconId, size, { variant });
  return new NextResponse(svg, {
    status: 200,
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
