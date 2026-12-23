import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { commerceMerchantService } from "@/services/commerce/merchant.service";
import { commerceRetailCatalogService } from "@/services/commerce/retail-catalog.service";
import { commerceWishlistService } from "@/services/commerce/wishlist.service";

describe("COM-3 saved products / wishlist", () => {
  it("saves/removes with isolation and live pricing; supports media reorder", async () => {
    let users: Array<{ id: string }> = [];
    try {
      users = await prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        take: 2,
        select: { id: true },
      });
    } catch {
      assert.ok(true, "skipped — no DB");
      return;
    }
    if (users.length < 2) {
      assert.ok(true, "skipped — need 2 users");
      return;
    }
    const merchantUser = users[0]!;
    const customer = users[1]!;

    await commerceMerchantService.register(merchantUser.id, {
      displayName: `WL Merchant ${Date.now()}`,
      merchantKind: "INDIVIDUAL",
    }).catch(() => null);

    const created = await commerceRetailCatalogService.createProduct(merchantUser.id, {
      title: `Wishlist Item ${Date.now()}`,
      basePriceMinor: 2500,
      mediaUrls: ["https://cdn.example.test/a.jpg", "https://cdn.example.test/b.jpg"],
      variant: { initialQty: 2 },
    });
    await commerceRetailCatalogService.publishProduct(merchantUser.id, created.product.id);

    const media = await prisma.commerceProductMedia.findMany({
      where: { productId: created.product.id },
      orderBy: { sortOrder: "asc" },
    });
    assert.ok(media.length >= 2);
    await commerceRetailCatalogService.reorderProductMedia(
      merchantUser.id,
      created.product.id,
      [media[1]!.id, media[0]!.id]
    );
    const after = await prisma.commerceProductMedia.findMany({
      where: { productId: created.product.id },
      orderBy: { sortOrder: "asc" },
    });
    assert.equal(after[0]!.id, media[1]!.id);
    assert.equal(after[0]!.isPrimary, true);

    await commerceWishlistService.saveProduct(customer.id, created.product.id);
    const list = await commerceWishlistService.listSaved(customer.id, { page: 1 });
    assert.ok(list.items.some((i) => i.product.id === created.product.id));
    assert.equal(
      list.items.find((i) => i.product.id === created.product.id)?.product.priceMinor,
      2500
    );

    // Isolation: merchant user list does not include customer's save as shared
    const otherList = await commerceWishlistService.listSaved(merchantUser.id, { page: 1 });
    assert.ok(!otherList.items.some((i) => i.savedId === list.items[0]?.savedId));

    await assert.rejects(
      () => commerceWishlistService.saveProduct(customer.id, "missing-product"),
      /not available/i
    );

    await commerceWishlistService.removeProduct(customer.id, created.product.id);
    const cleared = await commerceWishlistService.listSaved(customer.id, { page: 1 });
    assert.ok(!cleared.items.some((i) => i.product.id === created.product.id));
  });
});
