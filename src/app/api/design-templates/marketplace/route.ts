import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { templateMarketplaceService } from "@/services/template-engine/template-marketplace.service";
import { parsePaginationFromUrl, PUBLIC_GRID_LIMIT } from "@/lib/pagination";

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const { page, limit } = parsePaginationFromUrl(req.url, { limit: PUBLIC_GRID_LIMIT });
  const templates = await templateMarketplaceService.getMarketplace({
    category: params.get("category") ?? undefined,
    premium: params.get("premium") === "true" ? true : undefined,
    page,
    limit,
  });
  return NextResponse.json({ success: true, data: templates });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();

  if (body.action === "purchase") {
    const { creatorServices } = await import("@/services/creators");
    const { CreatorCommerceError } = await import("@/services/creators/creator-commerce.service");
    try {
      const result = await creatorServices.commerce.grantFreeLicense(session.user.id, body.templateId);
      return NextResponse.json({ success: true, data: result });
    } catch (error) {
      if (error instanceof CreatorCommerceError && error.code === "requires_payment") {
        try {
          const { paymentService } = await import("@/services/payments/payment.service");
          const amount = Number(error.details?.amountMinor ?? 0) / 100;
          const email = session.user.email;
          if (!email) {
            return NextResponse.json(
              { error: "Add an email to your account before purchasing a paid template." },
              { status: 400 }
            );
          }
          const quote = await creatorServices.commerce.quotePurchase(session.user.id, body.templateId);
          const checkout = await paymentService.initializePayment(
            session.user.id,
            null,
            "TEMPLATE_LICENSE",
            {
              amount,
              currency: typeof quote.currency === "string" ? quote.currency : "GHS",
              email,
              purpose: "TEMPLATE_LICENSE",
              metadata: {
                ...(quote.checkoutMetadata ?? { kind: "template-license", templateId: body.templateId }),
                processorFeeMinor: 0,
                taxMinor: 0,
              },
            },
            { idempotencyKey: `template-license:${session.user.id}:${body.templateId}` }
          );
          return NextResponse.json({
            success: false,
            requiresCheckout: true,
            data: checkout,
          });
        } catch {
          return NextResponse.json(
            {
              success: false,
              error: "Paid templates require a verified checkout. Live provider checkout is not available in this environment.",
              data: error.details,
            },
            { status: 402 }
          );
        }
      }
      if (error instanceof CreatorCommerceError) {
        return NextResponse.json({ error: error.message, code: error.code }, { status: 400 });
      }
      const fallback = await templateMarketplaceService.purchaseTemplate(session.user.id, body.templateId);
      if ("requiresPayment" in fallback && fallback.requiresPayment) {
        return NextResponse.json(
          {
            success: false,
            error: "Paid templates require a verified checkout. Direct unlock is not available.",
            data: fallback,
          },
          { status: 402 }
        );
      }
      return NextResponse.json({ success: true, data: fallback });
    }
  }

  if (body.action === "favorite") {
    const result = await templateMarketplaceService.toggleFavorite(session.user.id, body.templateId);
    return NextResponse.json({ success: true, data: result });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
