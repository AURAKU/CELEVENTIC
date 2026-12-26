import { NextResponse } from "next/server";
import { Permission } from "@/lib/rbac/types";
import { requireCeleCardPermission, requireProductionPermission } from "@/lib/require-admin";
import {
  adminCreatePurchaseOrder,
  adminReceivePurchaseOrder,
  adminReceiveStock,
  adminRecordShipment,
  adminResolveAfterSales,
  adminSnapshot,
  adminUpsertProduct,
  advanceFulfillment,
  programNfcItem,
} from "@/services/celeyou-hardware/commerce.service";
import type { AfterSalesCase, FulfillmentState, HardwareProduct } from "@/lib/celeyou-hardware/types";

export const dynamic = "force-dynamic";

async function requireCommerceAdmin() {
  return (
    (await requireProductionPermission(Permission.PRODUCTION_VIEW)) ||
    (await requireCeleCardPermission(Permission.CELECARD_VIEW))
  );
}

export async function GET() {
  const session = await requireCommerceAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await adminSnapshot();
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const session = await requireCommerceAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    if (body?.action === "upsert_product") {
      const manage =
        (await requireProductionPermission(Permission.PRODUCTION_INVENTORY_MANAGE)) ||
        (await requireCeleCardPermission(Permission.CELECARD_PRICING_MANAGE));
      if (!manage) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      const data = await adminUpsertProduct(body.product as HardwareProduct, session.user.id);
      return NextResponse.json({ success: true, data });
    }
    if (body?.action === "receive_stock") {
      const manage = await requireProductionPermission(Permission.PRODUCTION_INVENTORY_MANAGE);
      if (!manage) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      const data = await adminReceiveStock({
        productId: String(body.productId ?? ""),
        quantity: Number(body.quantity ?? 0),
        reason: String(body.reason ?? ""),
        actorUserId: session.user.id,
        lotCode: typeof body.lotCode === "string" ? body.lotCode : null,
      });
      return NextResponse.json({ success: true, data });
    }
    if (body?.action === "purchase_order") {
      const manage = await requireProductionPermission(Permission.PRODUCTION_INVENTORY_MANAGE);
      if (!manage) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      const data = await adminCreatePurchaseOrder({
        supplierId: String(body.supplierId ?? ""),
        productId: String(body.productId ?? ""),
        quantity: Number(body.quantity ?? 0),
        unitCostMinor: Number(body.unitCostMinor ?? 0),
        actorUserId: session.user.id,
      });
      return NextResponse.json({ success: true, data });
    }
    if (body?.action === "advance") {
      const manage = await requireProductionPermission(Permission.PRODUCTION_MANAGE);
      if (!manage) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      const data = await advanceFulfillment({
        orderId: String(body.orderId ?? ""),
        next: body.next as FulfillmentState,
        actorUserId: session.user.id,
        verifiedEvent: body.verifiedEvent === true,
      });
      return NextResponse.json({ success: true, data });
    }
    if (body?.action === "program_nfc") {
      const manage = await requireProductionPermission(Permission.PRODUCTION_NFC_WRITE);
      if (!manage) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      const data = await programNfcItem({
        orderId: String(body.orderId ?? ""),
        itemId: String(body.itemId ?? ""),
        serialNumber: String(body.serialNumber ?? ""),
        nfcPublicToken: String(body.nfcPublicToken ?? ""),
        nfcDestinationUrl: String(body.nfcDestinationUrl ?? ""),
        actorUserId: session.user.id,
      });
      return NextResponse.json({ success: true, data });
    }
    if (body?.action === "record_shipment") {
      const manage = await requireProductionPermission(Permission.PRODUCTION_MANAGE);
      if (!manage) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      const data = await adminRecordShipment({
        orderId: String(body.orderId ?? ""),
        trackingNumber: typeof body.trackingNumber === "string" ? body.trackingNumber : null,
        courierName: typeof body.courierName === "string" ? body.courierName : null,
        actorUserId: session.user.id,
      });
      return NextResponse.json({ success: true, data });
    }
    if (body?.action === "receive_po") {
      const manage = await requireProductionPermission(Permission.PRODUCTION_INVENTORY_MANAGE);
      if (!manage) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      const data = await adminReceivePurchaseOrder({
        purchaseOrderId: String(body.purchaseOrderId ?? ""),
        quantity: Number(body.quantity ?? 0),
        actorUserId: session.user.id,
      });
      return NextResponse.json({ success: true, data });
    }
    if (body?.action === "resolve_after_sales") {
      const manage = await requireProductionPermission(Permission.PRODUCTION_MANAGE);
      if (!manage) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      const status = String(body.status ?? "") as AfterSalesCase["status"];
      if (!["APPROVED", "REJECTED", "CLOSED"].includes(status)) {
        return NextResponse.json({ error: "Invalid after-sales status." }, { status: 400 });
      }
      const data = await adminResolveAfterSales({
        caseId: String(body.caseId ?? ""),
        status,
        actorUserId: session.user.id,
      });
      return NextResponse.json({ success: true, data });
    }
    return NextResponse.json({ error: "Unknown admin action." }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Admin action failed." },
      { status: 400 }
    );
  }
}
