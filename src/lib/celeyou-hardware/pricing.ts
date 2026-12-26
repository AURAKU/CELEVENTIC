import type { CartItem, DeliveryMethod, HardwareProduct, PromoCode } from "./types";

export type QuoteLine = {
  productId: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
};

export type HardwareQuote = {
  lines: QuoteLine[];
  subtotalMinor: number;
  discountMinor: number;
  deliveryMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: "GHS";
};

export function quoteHardwareCart(input: {
  items: Array<Pick<CartItem, "productId" | "quantity">>;
  products: HardwareProduct[];
  promo: PromoCode | null;
  delivery: DeliveryMethod | null;
  taxPercent: number;
  now?: Date;
}): HardwareQuote {
  const now = input.now ?? new Date();
  const lines: QuoteLine[] = input.items.map((item) => {
    const product = input.products.find((row) => row.id === item.productId);
    if (!product || !product.published) {
      throw new Error("A cart item is no longer available.");
    }
    if (item.quantity < 1 || item.quantity > 500) {
      throw new Error("Quantity must be between 1 and 500.");
    }
    const unitPriceMinor = product.retailPriceMinor;
    return {
      productId: product.id,
      quantity: item.quantity,
      unitPriceMinor,
      lineTotalMinor: unitPriceMinor * item.quantity,
    };
  });
  const subtotalMinor = lines.reduce((sum, line) => sum + line.lineTotalMinor, 0);
  let discountMinor = 0;
  if (input.promo && input.promo.active) {
    if (input.promo.expiresAt && new Date(input.promo.expiresAt).getTime() < now.getTime()) {
      throw new Error("This promo code has expired.");
    }
    if (subtotalMinor >= input.promo.minSubtotalMinor) {
      discountMinor =
        input.promo.kind === "PERCENT"
          ? Math.round((subtotalMinor * input.promo.value) / 100)
          : Math.min(subtotalMinor, input.promo.value);
    }
  }
  const afterDiscount = Math.max(0, subtotalMinor - discountMinor);
  let deliveryMinor = 0;
  if (input.delivery) {
    if (!input.delivery.active) throw new Error("That delivery method is not available.");
    deliveryMinor = input.delivery.priceMinor;
    if (input.delivery.freeOverMinor !== null && afterDiscount >= input.delivery.freeOverMinor) {
      deliveryMinor = 0;
    }
  }
  const taxMinor = Math.round((afterDiscount * Math.max(0, input.taxPercent)) / 100);
  return {
    lines,
    subtotalMinor,
    discountMinor,
    deliveryMinor,
    taxMinor,
    totalMinor: afterDiscount + deliveryMinor + taxMinor,
    currency: "GHS",
  };
}

export function minorToGhs(minor: number): number {
  return Math.round(minor) / 100;
}
