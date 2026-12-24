import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { creatorServices } from "@/services/creators";
import { CreatorPublishError } from "@/services/creators/creator-publish.service";
import { marketplacePriceBounds, quoteCreatorNetEarnings } from "@/lib/creators/pricing";
import {
  CREATOR_BUNDLES_LIVE,
  CREATOR_PROMOTIONS_LIVE,
  CREATOR_SCHEDULED_SALES_LIVE,
  CELEPOCKET_PRICE_RECOMMENDATIONS_LIVE,
} from "@/lib/creators/pricing";
import { CREATOR_SELECTABLE_LICENSE_TYPES } from "@/lib/creators/licenses";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  try {
    const result = await creatorServices.publish.validate(id, session.user.id);
    const agreements = await creatorServices.store.listAgreements();
    return NextResponse.json({
      success: true,
      data: {
        template: {
          id: result.template.id,
          licenseType: result.template.licenseType,
          priceMinor: result.template.priceMinor,
          currency: result.template.currency,
          isPremium: result.template.isPremium,
        },
        quote: result.quote,
        issues: result.issues,
        bounds: marketplacePriceBounds(agreements),
        selectableLicenses: CREATOR_SELECTABLE_LICENSE_TYPES,
        promotionsLive: CREATOR_PROMOTIONS_LIVE,
        scheduledSalesLive: CREATOR_SCHEDULED_SALES_LIVE,
        bundlesLive: CREATOR_BUNDLES_LIVE,
        celepocketRecommendationsLive: CELEPOCKET_PRICE_RECOMMENDATIONS_LIVE,
      },
    });
  } catch (error) {
    if (error instanceof CreatorPublishError) {
      const status = error.code === "forbidden" ? 403 : error.code === "not_found" ? 404 : 400;
      return NextResponse.json({ error: error.message, code: error.code }, { status });
    }
    return NextResponse.json({ error: "Could not load pricing." }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  try {
    await creatorServices.publish.requireCreator(session.user.id);
    if (body.preview) {
      const template = await creatorServices.store.getTemplate(id);
      if (!template || template.createdById !== session.user.id) {
        return NextResponse.json({ error: "Forbidden." }, { status: 403 });
      }
      const agreements = await creatorServices.store.listAgreements();
      const { resolveTemplateSaleAgreement } = await import("@/lib/creators/commission");
      const { majorToMinor } = await import("@/lib/creators/pricing");
      const priceMinor =
        typeof body.priceMinor === "number"
          ? Math.max(0, Math.trunc(body.priceMinor))
          : majorToMinor(body.priceMajor ?? 0, body.currency ?? template.currency);
      const agreement = resolveTemplateSaleAgreement(
        agreements,
        new Date(),
        template.id,
        template.productType,
        template.createdById
      );
      const quote = quoteCreatorNetEarnings({
        sellingPriceMinor: priceMinor,
        creatorShareBps: agreement.creatorShareBps,
        processorFeeMinor: Number(body.processorFeeMinor ?? 0) || 0,
        taxMinor: Number(body.taxMinor ?? 0) || 0,
        currency: body.currency ?? template.currency,
      });
      return NextResponse.json({ success: true, data: { quote, preview: true } });
    }
    const saved = await creatorServices.publish.updatePricing(id, session.user.id, {
      licenseType: String(body.licenseType ?? "FREE"),
      priceMinor: typeof body.priceMinor === "number" ? body.priceMinor : undefined,
      priceMajor: body.priceMajor,
      currency: typeof body.currency === "string" ? body.currency : undefined,
    });
    return NextResponse.json({ success: true, data: saved });
  } catch (error) {
    if (error instanceof CreatorPublishError) {
      const status = error.code === "forbidden" ? 403 : error.code === "not_found" ? 404 : 400;
      return NextResponse.json({ error: error.message, code: error.code, issues: error.issues }, { status });
    }
    return NextResponse.json({ error: "Could not save pricing." }, { status: 500 });
  }
}
