import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  countUnseededPublicCatalogGuides,
  listPublicGuides,
  seedCeleventicGuides,
} from "@/services/celeventic-guide/guide.service";
import type { GuideRole } from "@/lib/celeventic-guide/types";
import { isAppLocale } from "@/lib/i18n/constants";
import { LOCALE_COOKIE_NAME, parseLocaleCookie } from "@/lib/i18n/locale-cookie";

export async function GET(req: Request) {
  const searchParams = new URL(req.url).searchParams;
  const q = searchParams.get("q");
  const role = searchParams.get("role") as GuideRole | null;
  const category = searchParams.get("category") || searchParams.get("topic");
  const page = Number(searchParams.get("page") ?? 1);
  const requestedLocale = searchParams.get("locale");
  const cookieLocale = parseLocaleCookie((await cookies()).get(LOCALE_COOKIE_NAME)?.value);
  const locale = requestedLocale && isAppLocale(requestedLocale) ? requestedLocale : cookieLocale;
  const session = await getServerSession(authOptions);
  const listOpts = {
    q,
    role: role && role !== ("ALL" as GuideRole) ? role : null,
    category,
    viewerRole: session?.user?.role as string | undefined,
    locale,
    page,
  };

  let data = await listPublicGuides(listOpts);
  if (data.total === 0 && !q?.trim() && !listOpts.role && !listOpts.category) {
    const gap = await countUnseededPublicCatalogGuides().catch(() => 0);
    if (gap > 0) {
      await seedCeleventicGuides();
      data = await listPublicGuides(listOpts);
    }
  }

  return NextResponse.json({
    page: data.page,
    pages: data.pages,
    total: data.total,
    limit: data.limit,
    items: data.items,
  });
}
