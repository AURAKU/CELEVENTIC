import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { withCeleMarketStore } from "@/lib/celemarket/store";
import { addCartLine, allocateCartByMerchant, getCart } from "@/lib/celemarket/domain";
import { createUnpaidCommerceOrder } from "@/services/commerce/unpaid-order.service";
import { addCartItem, getPublicProduct } from "@/services/celeyou-hardware/commerce.service";

export const dynamic = "force-dynamic";

const addSchema = z.object({
  kind: z.enum(["retail", "hardware", "service", "rental", "wholesale", "digital"]),
  merchantKey: z.string().min(1).max(80),
  merchantName: z.string().min(1).max(120),
  title: z.string().min(1).max(160),
  quantity: z.number().int().min(1).max(20).default(1),
  unitPriceMinor: z.number().int().min(0),
  currency: z.string().min(3).max(3).default("GHS"),
  productId: z.string().max(80).optional(),
  variantId: z.string().max(80).optional(),
  hardwareSlug: z.string().max(80).optional(),
  vendorSlug: z.string().max(80).optional(),
  href: z.string().min(1).max(240),
  checkoutOwner: z.enum(["commerce_unpaid_order", "celeyou_hardware", "marketplace_booking"]),
});

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await withCeleMarketStore((store) => {
    const snapshot = store.read();
    const cart = getCart(snapshot, session.user.id);
    store.write(snapshot);
    return { cart, allocations: allocateCartByMerchant(cart) };
  });
  return NextResponse.json({
    success: true,
    data,
    paymentTaken: false,
    stockReserved: false,
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = addSchema.parse(await req.json());
    const cart = await withCeleMarketStore((store) => {
      const snapshot = store.read();
      const next = addCartLine(snapshot, session.user.id, body);
      store.write(snapshot);
      return next;
    });
    return NextResponse.json({ success: true, data: cart, paymentTaken: false });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not update cart" },
      { status: 400 }
    );
  }
}

export async function PUT() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const snapshot = await withCeleMarketStore((store) => {
    const data = store.read();
    return getCart(data, session.user.id);
  });

  const results: Array<Record<string, unknown>> = [];
  for (const group of allocateCartByMerchant(snapshot)) {
    if (group.checkoutOwner === "celeyou_hardware") {
      for (const line of group.lines) {
        const key = line.hardwareSlug || line.productId || "";
        const listed = key ? await getPublicProduct(key) : null;
        const storeHref = listed ? `/celeyou/shop/${listed.product.slug}` : line.href;
        if (!listed) {
          results.push({
            lineId: line.id,
            ok: false,
            checkoutOwner: group.checkoutOwner,
            href: storeHref,
            paymentTaken: false,
            error: "That official CeleYou product is not available.",
          });
          continue;
        }
        if (listed.product.personalizationRequired) {
          results.push({
            lineId: line.id,
            ok: false,
            checkoutOwner: group.checkoutOwner,
            href: storeHref,
            paymentTaken: false,
            needsPersonalization: true,
            error: "Personalize this item on the official CeleYou Store before checkout.",
          });
          continue;
        }
        try {
          await addCartItem({
            userId: session.user.id,
            productId: listed.product.id,
            quantity: line.quantity,
          });
          results.push({
            lineId: line.id,
            ok: true,
            checkoutOwner: group.checkoutOwner,
            href: "/celeyou/shop/cart",
            paymentTaken: false,
            note: "Official CeleYou Store checkout stays on the existing hardware cart.",
          });
        } catch (error) {
          results.push({
            lineId: line.id,
            ok: false,
            checkoutOwner: group.checkoutOwner,
            href: storeHref,
            paymentTaken: false,
            error: error instanceof Error ? error.message : "Open the CeleYou product page to finish this item.",
          });
        }
      }
      continue;
    }
    if (group.checkoutOwner === "marketplace_booking") {
      results.push({
        merchantKey: group.merchantKey,
        checkoutOwner: group.checkoutOwner,
        href: group.lines[0]?.href ?? "/marketplace",
        paymentTaken: false,
        note: "Service, venue, hire, and rental checkout stay on existing booking and quote flows.",
      });
      continue;
    }
    for (const line of group.lines) {
      if (!line.productId) {
        results.push({ lineId: line.id, ok: false, error: "Missing product" });
        continue;
      }
      const created = await createUnpaidCommerceOrder({
        buyerUserId: session.user.id,
        productId: line.productId,
        variantId: line.variantId,
        quantity: line.quantity,
      });
      results.push({
        lineId: line.id,
        ok: created.ok,
        error: created.ok ? undefined : created.error,
        paymentTaken: false,
        stockReserved: false,
      });
    }
  }

  return NextResponse.json({
    success: true,
    paymentTaken: false,
    liveMoney: false,
    stockReserved: false,
    results,
  });
}
