import type { AvailabilityState, HardwareProduct, InventoryBucket } from "./types";

export function availableQty(bucket: InventoryBucket | undefined): number {
  if (!bucket) return 0;
  return Math.max(0, bucket.onHand - bucket.reserved);
}

export function resolveAvailability(
  product: HardwareProduct,
  bucket: InventoryBucket | undefined
): AvailabilityState {
  if (product.discontinued || !product.published) return "discontinued";
  const qty = availableQty(bucket);
  if (qty > 0) return "available";
  if (product.preorder) return "preorder";
  return "out_of_stock";
}

export function canReserve(product: HardwareProduct, bucket: InventoryBucket | undefined, quantity: number): boolean {
  const state = resolveAvailability(product, bucket);
  if (state === "available") return availableQty(bucket) >= quantity;
  if (state === "preorder") return quantity > 0;
  return false;
}
