import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, beforeEach } from "node:test";
import { advertisedCapabilities } from "@/lib/celeyou-hardware/capabilities";
import { SEED_HARDWARE_PRODUCTS } from "@/lib/celeyou-hardware/catalogue-seed";
import { HARDWARE_CATEGORIES } from "@/lib/celeyou-hardware/types";
import {
  CELEYOU_HARDWARE_TRANSLATIONS,
  CELEYOU_HARDWARE_ZH,
  hardwareCategoryLabel,
} from "@/lib/celeyou-hardware/translations";
import {
  HARDWARE_PRODUCT_COPY,
  hardwareProductCopyKey,
  localizeHardwareProductField,
} from "@/lib/celeyou-hardware/product-copy";
import { resolveAvailability } from "@/lib/celeyou-hardware/availability";
import { quoteHardwareCart } from "@/lib/celeyou-hardware/pricing";
import { canTransitionFulfillment } from "@/lib/celeyou-hardware/state-machine";
import { nfcUrlContainsSecret, validateArtworkMapping } from "@/lib/celeyou-hardware/artwork";
import { CELEYOU_MARK_FOUNDER_LOCKED, CELEYOU_MARK_PATH } from "@/lib/digital-business-card/brand-lock";
import { interpretLocalCommand } from "@/services/celepocket/local-command";
import {
  activateDevice,
  addCartItem,
  adminCreatePurchaseOrder,
  adminReceivePurchaseOrder,
  adminReceiveStock,
  adminRecordShipment,
  adminResolveAfterSales,
  adminSnapshot,
  adminUpsertProduct,
  advanceFulfillment,
  approveArtwork,
  confirmHardwarePayment,
  createOrderFromCart,
  getCart,
  getPublicProduct,
  listPublicCatalogue,
  listSavedAndRecent,
  mergeSaved,
  openAfterSales,
  pocketHardwareAnswer,
  programNfcItem,
  saveArtwork,
  toggleSaved,
} from "@/services/celeyou-hardware/commerce.service";
import {
  createMemoryHardwareStore,
  setHardwareStoreForTests,
} from "@/services/celeyou-hardware/store";

const personalization = {
  profileMode: "assign_after" as const,
  digitalCardId: null,
  displayName: "Ama Serwaa",
  title: "Founder",
  company: "CELE",
  photoUrl: null,
  logoUrl: null,
  finishId: "matte-black",
  cardholderName: "Ama Serwaa",
  giftRecipientEmail: null,
  corporateRows: [],
};

describe("CeleYou hardware commerce", () => {
  beforeEach(() => {
    setHardwareStoreForTests(createMemoryHardwareStore());
  });

  it("localizes every hardware category in EN, FR, and zh", () => {
    const catalog = new Map(CELEYOU_HARDWARE_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row]));
    for (const category of HARDWARE_CATEGORIES) {
      const key = `celeyou.cat_${category}`;
      const row = catalog.get(key);
      assert.ok(row?.enValue?.trim(), `missing EN ${key}`);
      assert.ok(row?.frValue?.trim(), `missing FR ${key}`);
      assert.ok(CELEYOU_HARDWARE_ZH[key]?.trim(), `missing zh ${key}`);
      assert.equal(hardwareCategoryLabel(category, (lookup) => CELEYOU_HARDWARE_ZH[lookup] ?? lookup), CELEYOU_HARDWARE_ZH[key]);
    }
  });

  it("localizes every seeded hardware product name, summary, and description", () => {
    const catalog = new Map(CELEYOU_HARDWARE_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row]));
    for (const product of SEED_HARDWARE_PRODUCTS) {
      const copy = HARDWARE_PRODUCT_COPY[product.id];
      assert.ok(copy, `missing copy ${product.id}`);
      for (const field of ["name", "summary", "description"] as const) {
        const key = hardwareProductCopyKey(product.id, field);
        const row = catalog.get(key);
        assert.equal(row?.enValue, product[field]);
        assert.ok(row?.frValue?.trim(), `missing FR ${key}`);
        assert.ok(CELEYOU_HARDWARE_ZH[key]?.trim(), `missing zh ${key}`);
        assert.equal(
          localizeHardwareProductField(product.id, field, product[field], (lookup) => CELEYOU_HARDWARE_ZH[lookup] ?? lookup),
          copy[field].zh
        );
      }
    }
  });

  it("keeps the founder-locked CeleYou mark path", () => {
    assert.equal(CELEYOU_MARK_FOUNDER_LOCKED, true);
    assert.equal(CELEYOU_MARK_PATH, "/digital-cards/brands/celeyou-mark.png");
    const png = readFileSync(join(process.cwd(), "public/digital-cards/brands/celeyou-mark.png"));
    assert.ok(png.length > 100);
  });

  it("does not advertise uncertified tracking networks or fabricated stock", async () => {
    const catalogue = await listPublicCatalogue({});
    assert.equal(catalogue.honesty.fabricatedStock, false);
    assert.equal(catalogue.honesty.liveFindMy, false);
    for (const product of catalogue.products) {
      assert.equal(product.capabilities.appleFindMy, false);
      assert.equal(product.capabilities.googleFindHub, false);
      assert.equal(product.advertisedCapabilities.includes("Apple Find My"), false);
      if (product.availability === "available") {
        assert.ok(product.availableQty > 0);
      }
    }
    const tracking = SEED_HARDWARE_PRODUCTS.find((row) => row.id === "hw_tracking_card");
    assert.ok(tracking);
    assert.equal(advertisedCapabilities(tracking!).includes("CeleFind passive lost-and-found"), true);
    assert.equal(resolveAvailability(tracking!, { ...emptyBucket(tracking!.id), onHand: 0 }), "preorder");
  });

  it("prices on the server and ignores a mismatched client total", async () => {
    await adminReceiveStock({
      productId: "hw_basic_matte_black",
      quantity: 5,
      reason: "Isolated test receipt",
      actorUserId: "admin",
    });
    await addCartItem({
      guestToken: "guest-a",
      productId: "hw_basic_matte_black",
      quantity: 2,
      personalization,
    });
    const quote = quoteHardwareCart({
      items: [{ productId: "hw_basic_matte_black", quantity: 2 }],
      products: SEED_HARDWARE_PRODUCTS,
      promo: null,
      delivery: {
        id: "standard",
        name: "Standard delivery",
        kind: "standard",
        priceMinor: 2500,
        estimateDaysMin: 3,
        estimateDaysMax: 7,
        freeOverMinor: 50000,
        active: true,
        courierApiConfigured: false,
      },
      taxPercent: 0,
    });
    assert.equal(quote.subtotalMinor, 39800);
    await assert.rejects(
      () =>
        createOrderFromCart({
          guestToken: "guest-a",
          email: "guest@example.com",
          kind: "guest",
          clientTotalMinor: 1,
          address: sampleAddress(),
        }),
      /total changed/i
    );
  });

  it("prevents overselling reserved stock", async () => {
    await adminReceiveStock({
      productId: "hw_keychain",
      quantity: 1,
      reason: "Isolated test receipt",
      actorUserId: "admin",
    });
    await addCartItem({ guestToken: "g1", productId: "nfc-keychain", quantity: 1 });
    await addCartItem({ guestToken: "g2", productId: "hw_keychain", quantity: 1 });
    await createOrderFromCart({
      guestToken: "g1",
      email: "one@example.com",
      kind: "guest",
      address: sampleAddress(),
    });
    await assert.rejects(
      () =>
        createOrderFromCart({
          guestToken: "g2",
          email: "two@example.com",
          kind: "guest",
          address: sampleAddress(),
        }),
      /Insufficient stock|not available/i
    );
  });

  it("blocks fulfillment until payment is confirmed and artwork is approved", async () => {
    await adminReceiveStock({
      productId: "hw_basic_matte_black",
      quantity: 2,
      reason: "Isolated test receipt",
      actorUserId: "admin",
    });
    await addCartItem({
      userId: "user-1",
      productId: "hw_basic_matte_black",
      quantity: 1,
      personalization,
    });
    const created = await createOrderFromCart({
      userId: "user-1",
      email: "ama@example.com",
      kind: "registered",
      address: sampleAddress(),
    });
    await assert.rejects(
      () =>
        advanceFulfillment({
          orderId: created.orderId,
          next: "PRODUCTION",
          actorUserId: "admin",
          verifiedEvent: true,
        }),
      /payment is confirmed|Invalid fulfillment/i
    );
    await confirmHardwarePayment({
      orderId: created.orderId,
      amountMinor: created.totalMinor,
      currency: "GHS",
      channel: "paystack",
    });
    await assert.rejects(
      () =>
        advanceFulfillment({
          orderId: created.orderId,
          next: "PRODUCTION",
          actorUserId: "admin",
          verifiedEvent: true,
        }),
      /artwork approval|Invalid fulfillment/i
    );
    const order = await getPublicProduct("personalized-nfc-identity-card-matte-black");
    assert.ok(order);
    const paid = await confirmHardwarePayment({
      orderId: created.orderId,
      amountMinor: created.totalMinor,
      currency: "GHS",
      channel: "paystack",
    });
    assert.equal(paid.paymentState, "CONFIRMED");
  });

  it("requires a one-time activation credential and keeps NFC URLs public", async () => {
    await adminReceiveStock({
      productId: "hw_sticker_ntag213",
      quantity: 1,
      reason: "Isolated test receipt",
      actorUserId: "admin",
    });
    await addCartItem({ userId: "user-2", productId: "hw_sticker_ntag213", quantity: 1 });
    const created = await createOrderFromCart({
      userId: "user-2",
      email: "kojo@example.com",
      kind: "registered",
      address: sampleAddress(),
    });
    await confirmHardwarePayment({
      orderId: created.orderId,
      amountMinor: created.totalMinor,
      currency: "GHS",
      channel: "paystack",
    });
    await advanceFulfillment({
      orderId: created.orderId,
      next: "PRODUCTION",
      actorUserId: "staff",
      verifiedEvent: true,
    });
    await advanceFulfillment({
      orderId: created.orderId,
      next: "NFC_PROGRAMMING",
      actorUserId: "staff",
      verifiedEvent: true,
    });
    const { withHardwareStore } = await import("@/services/celeyou-hardware/store");
    const itemId = await withHardwareStore((store) => store.read().orders[0]!.items[0]!.id);
    const queued = await adminSnapshot();
    assert.equal(queued.nfcQueue.some((row) => row.itemId === itemId), true);
    const programmed = await programNfcItem({
      orderId: created.orderId,
      itemId,
      serialNumber: "SN-TEST-1",
      nfcPublicToken: "nfc_public_token_ok",
      nfcDestinationUrl: "https://www.celeventic.com/n/nfc_public_token_ok",
      actorUserId: "staff",
    });
    assert.equal(nfcUrlContainsSecret(programmed.nfcDestinationUrl), false);
    await assert.rejects(
      () => activateDevice({ userId: "user-2", serialNumber: "SN-TEST-1" }),
      /not proof of ownership/i
    );
    const activated = await activateDevice({
      userId: "user-2",
      activationCode: programmed.activationCode,
    });
    assert.equal(activated.activation, "ACTIVATED");
    await assert.rejects(
      () => activateDevice({ userId: "user-3", activationCode: programmed.activationCode }),
      /already used|not accepted/i
    );
  });

  it("rejects unsupported capability advertising on admin upsert", async () => {
    const product = { ...SEED_HARDWARE_PRODUCTS[0]!, capabilities: { ...SEED_HARDWARE_PRODUCTS[0]!.capabilities, appleFindMy: true } };
    await assert.rejects(() => adminUpsertProduct(product, "admin"), /Find My/);
  });

  it("answers CelePocket hardware questions from account records only", async () => {
    const parsed = interpretLocalCommand("Where is my CeleYou order?");
    assert.equal(parsed.ok, true);
    if (parsed.ok) assert.equal(parsed.action.kind, "hardware_query");
    const answer = await pocketHardwareAnswer("nobody", "Where is my CeleYou order?");
    assert.match(answer ?? "", /No CeleYou hardware order/);
  });

  it("validates NFC mapping and fulfillment transitions", () => {
    const mapping = validateArtworkMapping({
      qrDestination: "https://www.celeventic.com/u/ama",
      nfcDestination: "https://www.celeventic.com/n/abc123",
    });
    assert.equal(mapping.qrReadable, true);
    assert.equal(mapping.nfcSafe, true);
    assert.equal(canTransitionFulfillment("PAYMENT_PENDING", "PRODUCTION"), false);
    assert.equal(canTransitionFulfillment("PAYMENT_PENDING", "PAYMENT_CONFIRMED"), true);
  });

  it("stores approved artwork versions after payment", async () => {
    await adminReceiveStock({
      productId: "hw_basic_pearl_white",
      quantity: 1,
      reason: "Isolated test receipt",
      actorUserId: "admin",
    });
    await addCartItem({
      userId: "user-4",
      productId: "hw_basic_pearl_white",
      quantity: 1,
      personalization: { ...personalization, finishId: "pearl-white" },
    });
    const created = await createOrderFromCart({
      userId: "user-4",
      email: "efua@example.com",
      kind: "registered",
      address: sampleAddress(),
    });
    await confirmHardwarePayment({
      orderId: created.orderId,
      amountMinor: created.totalMinor,
      currency: "GHS",
      channel: "paystack",
    });
    const { withHardwareStore } = await import("@/services/celeyou-hardware/store");
    const itemId = await withHardwareStore((store) => store.read().orders.at(-1)!.items[0]!.id);
    await saveArtwork({
      orderId: created.orderId,
      itemId,
      actorUserId: "user-4",
      qrDestination: "https://www.celeventic.com/u/efua",
      nfcDestination: "https://www.celeventic.com/n/efua_nfc",
      frontPreview: "front-v1",
      backPreview: "back-v1",
    });
    const approved = await approveArtwork({
      orderId: created.orderId,
      itemId,
      actorUserId: "user-4",
    });
    assert.equal(approved.fulfillmentState, "ARTWORK_APPROVED");
    const produced = await advanceFulfillment({
      orderId: created.orderId,
      next: "PRODUCTION",
      actorUserId: "admin",
      verifiedEvent: true,
    });
    assert.equal(produced.fulfillmentState, "PRODUCTION");
    await assert.rejects(
      () =>
        saveArtwork({
          orderId: created.orderId,
          itemId,
          actorUserId: "user-4",
          qrDestination: "https://www.celeventic.com/u/efua",
          nfcDestination: "https://www.celeventic.com/n/efua_nfc",
          frontPreview: "front-v2",
          backPreview: "back-v2",
        }),
      /before production/i
    );
  });

  it("keeps saved items, named cart lines, and guest after-sales behind the tracking credential", async () => {
    await toggleSaved("guest:shopper", "hw_keychain");
    const lists = await listSavedAndRecent("guest:shopper");
    assert.deepEqual(lists.saved, ["hw_keychain"]);
    assert.equal(lists.products[0]?.id, "hw_keychain");
    const merged = await mergeSaved("guest:shopper", "user:shopper");
    assert.deepEqual(merged.saved, ["hw_keychain"]);
    assert.equal((await listSavedAndRecent("guest:shopper")).saved.length, 0);

    await adminReceiveStock({
      productId: "hw_keychain",
      quantity: 2,
      reason: "Isolated test receipt",
      actorUserId: "admin",
    });
    await addCartItem({ guestToken: "guest-save", productId: "hw_keychain", quantity: 1 });
    const cart = await getCart({ guestToken: "guest-save" });
    assert.equal(cart.cart?.items[0]?.name?.includes("Keychain") || Boolean(cart.cart?.items[0]?.sku), true);

    const created = await createOrderFromCart({
      guestToken: "guest-save",
      email: "guest@example.com",
      kind: "guest",
      address: sampleAddress(),
    });
    await assert.rejects(
      () =>
        openAfterSales({
          reference: created.order.reference,
          kind: "RETURN",
          reason: "Guest return without credential",
        }),
      /Not allowed/
    );
    await assert.rejects(
      () =>
        openAfterSales({
          reference: created.order.reference,
          kind: "RETURN",
          reason: "Guest return before delivery",
          trackingSecret: created.trackingSecret,
          email: "guest@example.com",
        }),
      /not eligible/
    );
    await confirmHardwarePayment({
      orderId: created.orderId,
      amountMinor: created.totalMinor,
      currency: "GHS",
      channel: "paystack",
    });
    for (const next of [
      "PRODUCTION",
      "NFC_PROGRAMMING",
      "DEVICE_ASSIGNMENT",
      "QC",
      "READY_FOR_DISPATCH",
      "DISPATCHED",
      "IN_TRANSIT",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
    ] as const) {
      await advanceFulfillment({
        orderId: created.orderId,
        next,
        actorUserId: "staff",
        verifiedEvent: true,
      });
    }
    const opened = await openAfterSales({
      reference: created.order.reference,
      kind: "RETURN",
      reason: "Guest return with credential",
      trackingSecret: created.trackingSecret,
      email: "guest@example.com",
    });
    assert.equal(opened.status, "OPEN");
    const resolved = await adminResolveAfterSales({
      caseId: opened.id,
      status: "APPROVED",
      actorUserId: "admin",
    });
    assert.equal(resolved.status, "APPROVED");
  });

  it("receives purchase orders into recorded stock and keeps shipment GPS off", async () => {
    const po = await adminCreatePurchaseOrder({
      supplierId: "sup_nfc_cards",
      productId: "hw_sticker_ntag213",
      quantity: 4,
      unitCostMinor: 500,
      actorUserId: "admin",
    });
    const received = await adminReceivePurchaseOrder({
      purchaseOrderId: po.id,
      quantity: 4,
      actorUserId: "admin",
    });
    assert.equal(received.status, "RECEIVED");

    await addCartItem({ userId: "user-ship", productId: "hw_sticker_ntag213", quantity: 1 });
    const created = await createOrderFromCart({
      userId: "user-ship",
      email: "ship@example.com",
      kind: "registered",
      address: sampleAddress(),
    });
    await confirmHardwarePayment({
      orderId: created.orderId,
      amountMinor: created.totalMinor,
      currency: "GHS",
      channel: "paystack",
    });
    const shipped = await adminRecordShipment({
      orderId: created.orderId,
      trackingNumber: "MANUAL-1",
      courierName: "Manual fulfillment",
      actorUserId: "admin",
    });
    assert.equal(shipped.shipments[0]?.liveGps, false);
    assert.equal(shipped.shipments[0]?.trackingNumber, "MANUAL-1");
  });

  it("lets a guest approve artwork with the order actor and blocks NFC until that approval", async () => {
    await adminReceiveStock({
      productId: "hw_basic_matte_black",
      quantity: 1,
      reason: "Isolated test receipt",
      actorUserId: "admin",
    });
    await assert.rejects(
      () => addCartItem({ guestToken: "guest-art", productId: "personalized-nfc-identity-card-matte-black", quantity: 1 }),
      /Personalize this item/
    );
    await addCartItem({
      guestToken: "guest-art",
      productId: "hw_basic_matte_black",
      quantity: 1,
      personalization,
    });
    const created = await createOrderFromCart({
      guestToken: "guest-art",
      email: "guest-art@example.com",
      kind: "guest",
      address: sampleAddress(),
    });
    await confirmHardwarePayment({
      orderId: created.orderId,
      amountMinor: created.totalMinor,
      currency: "GHS",
      channel: "paystack",
    });
    const { withHardwareStore } = await import("@/services/celeyou-hardware/store");
    const itemId = await withHardwareStore((store) => store.read().orders.at(-1)!.items[0]!.id);
    await assert.rejects(
      () =>
        advanceFulfillment({
          orderId: created.orderId,
          next: "PRODUCTION",
          actorUserId: "admin",
          verifiedEvent: true,
        }),
      /artwork approval|Invalid fulfillment/i
    );
    await saveArtwork({
      orderId: created.orderId,
      itemId,
      actorUserId: "guest:CYH",
      qrDestination: "https://www.celeventic.com/u/guest",
      nfcDestination: "https://www.celeventic.com/n/guest_nfc",
      frontPreview: "front:guest",
      backPreview: "back:guest",
    });
    const approved = await approveArtwork({
      orderId: created.orderId,
      itemId,
      actorUserId: "guest:CYH",
    });
    assert.equal(approved.fulfillmentState, "ARTWORK_APPROVED");
    assert.equal(approved.items[0]?.artworkApproved, true);
    await advanceFulfillment({
      orderId: created.orderId,
      next: "PRODUCTION",
      actorUserId: "staff",
      verifiedEvent: true,
    });
    await advanceFulfillment({
      orderId: created.orderId,
      next: "NFC_PROGRAMMING",
      actorUserId: "staff",
      verifiedEvent: true,
    });
    const programmed = await programNfcItem({
      orderId: created.orderId,
      itemId,
      serialNumber: "SN-GUEST-1",
      nfcPublicToken: "guest_nfc",
      nfcDestinationUrl: "https://www.celeventic.com/n/guest_nfc",
      actorUserId: "staff",
    });
    assert.equal(programmed.nfcDestinationUrl, "https://www.celeventic.com/n/guest_nfc");
  });
});

function sampleAddress() {
  return {
    recipientName: "Ama Serwaa",
    recipientPhone: "0240000000",
    recipientEmail: "ama@example.com",
    ghanaPostGps: "GA-123-4567",
    region: "Greater Accra",
    city: "Accra",
    town: null,
    landmark: null,
    mapPin: null,
    instructions: null,
  };
}

function emptyBucket(productId: string) {
  return {
    productId,
    sku: "x",
    onHand: 0,
    reserved: 0,
    incoming: 0,
    damaged: 0,
    returned: 0,
    supplierStock: 0,
    warehouseLocation: "MAIN-VAULT",
    reorderThreshold: 10,
    lotCode: null,
  };
}
