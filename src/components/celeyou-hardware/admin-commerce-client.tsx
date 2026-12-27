"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { writeCeleCardNfcUrl } from "@/lib/digital-business-card/nfc-write";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type AdminOrder = {
  id: string;
  reference: string;
  paymentState: string;
  fulfillmentState: string;
  items: Array<{
    id: string;
    name: string;
    sku: string;
    serialNumber: string | null;
    nfcDestinationUrl: string | null;
    artworkApproved: boolean;
    personalizationRequired: boolean;
  }>;
};

type NfcQueueItem = {
  orderId: string;
  itemId: string;
  reference: string;
  sku: string;
  name: string;
  quantity: number;
  fulfillmentState: string;
  personalizationRequired: boolean;
  artworkApproved: boolean;
  artworkReady: boolean;
  cardholderName: string | null;
  suggestedToken: string;
  suggestedUrl: string;
  qrDestination: string | null;
};

type AdminPayload = {
  products: Array<{ id: string; sku: string; name: string; retailPriceMinor: number; slug: string }>;
  inventory: Array<{ productId: string; onHand: number; reserved: number; incoming: number }>;
  orders: AdminOrder[];
  afterSales: Array<{ id: string; kind: string; status: string; reason: string }>;
  purchaseOrders: Array<{ id: string; poNumber: string; productId: string; quantityOrdered: number; quantityReceived: number; status: string }>;
  suppliers: Array<{ id: string; name: string }>;
  lowStock: unknown[];
  margin: { inventoryCostMinor: number; confirmedSalesMinor: number };
  nfcQueue: NfcQueueItem[];
};

export function CeleYouHardwareAdminClient() {
  const { t } = useLocale();
  const [data, setData] = useState<AdminPayload | null>(null);
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState("10");
  const [reason, setReason] = useState("Opening stock receipt");
  const [error, setError] = useState<string | null>(null);
  const [nfc, setNfc] = useState({ orderId: "", itemId: "", serialNumber: "", token: "", url: "" });
  const [activationNotice, setActivationNotice] = useState<string | null>(null);
  const [nfcMessage, setNfcMessage] = useState<string | null>(null);
  const [shipment, setShipment] = useState({ orderId: "", trackingNumber: "", courierName: "Manual fulfillment" });
  const [po, setPo] = useState({ supplierId: "", productId: "", quantity: "10", unitCostMinor: "1000" });
  const [upsert, setUpsert] = useState({ id: "", sku: "", name: "", slug: "", price: "19900" });

  async function refresh() {
    const res = await fetch("/api/admin/celeyou/commerce");
    const payload = await res.json();
    if (!payload.success) {
      setError(payload.error || "Forbidden");
      return;
    }
    setData(payload.data);
    setProductId(payload.data.products[0]?.id ?? "");
    setPo((current) => ({
      ...current,
      supplierId: current.supplierId || payload.data.suppliers[0]?.id || "",
      productId: current.productId || payload.data.products[0]?.id || "",
    }));
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function post(body: Record<string, unknown>) {
    const res = await fetch("/api/admin/celeyou/commerce", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await res.json();
    setError(payload.success ? null : payload.error);
    await refresh();
    return payload;
  }

  if (!data) return <p className="p-6 text-sm">{error ?? "Loading commerce command center…"}</p>;

  return (
    <div className="space-y-6 p-6">
      <h1 className="font-display text-3xl font-bold">{t("celeyou.admin_title")}</h1>
      <p className="text-sm text-slate-600">
        Catalogue, inventory, orders, NFC programming, fulfillment, logistics, returns, and warranty. Stock is never
        fabricated. Production Hub remains the manufacturing workstation. Live courier GPS is not claimed.
      </p>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      <section className="space-y-2">
        <h2 className="font-semibold">Catalogue upsert</h2>
        <div className="flex flex-wrap gap-2">
          <Input value={upsert.id} onChange={(e) => setUpsert({ ...upsert, id: e.target.value })} placeholder="Product id" />
          <Input value={upsert.sku} onChange={(e) => setUpsert({ ...upsert, sku: e.target.value })} placeholder="SKU" />
          <Input value={upsert.slug} onChange={(e) => setUpsert({ ...upsert, slug: e.target.value })} placeholder="Slug" />
          <Input value={upsert.name} onChange={(e) => setUpsert({ ...upsert, name: e.target.value })} placeholder="Name" />
          <Input value={upsert.price} onChange={(e) => setUpsert({ ...upsert, price: e.target.value })} placeholder="Price minor" />
          <Button
            type="button"
            onClick={() => {
              const existing = data.products.find((row) => row.id === upsert.id);
              void post({
                action: "upsert_product",
                product: {
                  ...(existing ?? data.products[0]),
                  id: upsert.id || existing?.id,
                  sku: upsert.sku || existing?.sku,
                  slug: upsert.slug || existing?.slug,
                  name: upsert.name || existing?.name,
                  retailPriceMinor: Number(upsert.price),
                },
              });
            }}
          >
            Save product
          </Button>
        </div>
      </section>

      <section>
        <h2 className="font-semibold">Inventory receipt</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <select className="min-h-11 rounded-xl border px-3" value={productId} onChange={(e) => setProductId(e.target.value)}>
            {data.products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.sku}
              </option>
            ))}
          </select>
          <Input value={qty} onChange={(e) => setQty(e.target.value)} className="w-24" />
          <Input value={reason} onChange={(e) => setReason(e.target.value)} className="w-64" />
          <Button
            type="button"
            onClick={() => void post({ action: "receive_stock", productId, quantity: Number(qty), reason })}
          >
            Receive stock
          </Button>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Purchase orders</h2>
        <div className="flex flex-wrap gap-2">
          <select
            className="min-h-11 rounded-xl border px-3"
            value={po.supplierId}
            onChange={(e) => setPo({ ...po, supplierId: e.target.value })}
          >
            {data.suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>
          <select
            className="min-h-11 rounded-xl border px-3"
            value={po.productId}
            onChange={(e) => setPo({ ...po, productId: e.target.value })}
          >
            {data.products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.sku}
              </option>
            ))}
          </select>
          <Input value={po.quantity} onChange={(e) => setPo({ ...po, quantity: e.target.value })} className="w-24" />
          <Input
            value={po.unitCostMinor}
            onChange={(e) => setPo({ ...po, unitCostMinor: e.target.value })}
            className="w-28"
          />
          <Button
            type="button"
            onClick={() =>
              void post({
                action: "purchase_order",
                supplierId: po.supplierId,
                productId: po.productId,
                quantity: Number(po.quantity),
                unitCostMinor: Number(po.unitCostMinor),
              })
            }
          >
            Create PO
          </Button>
        </div>
        <ul className="text-sm">
          {data.purchaseOrders.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-2 py-1">
              {row.poNumber} · {row.status} · {row.quantityReceived}/{row.quantityOrdered}
              {row.status !== "RECEIVED" ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    void post({
                      action: "receive_po",
                      purchaseOrderId: row.id,
                      quantity: row.quantityOrdered - row.quantityReceived,
                    })
                  }
                >
                  Receive remaining
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-semibold">Catalogue</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {data.products.map((product) => {
            const bucket = data.inventory.find((row) => row.productId === product.id);
            return (
              <li key={product.id}>
                {product.sku} · {product.name} · GH₵{(product.retailPriceMinor / 100).toFixed(2)} · on hand{" "}
                {bucket?.onHand ?? 0} · reserved {bucket?.reserved ?? 0} · incoming {bucket?.incoming ?? 0}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">{t("celeyou.admin_nfc_queue")}</h2>
        <p className="text-sm text-slate-600">{t("celeyou.admin_nfc_hub")}</p>
        <Link href="/admin/celeyou/production/workstation" className="text-sm font-semibold text-[#0B8A83]">
          {t("celeyou.admin_program_nfc")}
        </Link>
        {(data.nfcQueue ?? []).length === 0 ? <p className="text-sm text-slate-500">{t("celeyou.admin_nfc_empty")}</p> : null}
        <ul className="space-y-2 text-sm">
          {(data.nfcQueue ?? []).map((row) => (
            <li key={`${row.orderId}-${row.itemId}`} className="rounded-xl border p-3">
              <p>
                {row.reference} · {row.sku} · {row.name} · {row.fulfillmentState}
              </p>
              {row.cardholderName ? <p className="text-xs text-slate-500">{row.cardholderName}</p> : null}
              {row.artworkReady ? null : <p className="text-xs text-amber-700">{t("celeyou.admin_artwork_pending")}</p>}
              <Button
                type="button"
                variant="outline"
                className="mt-2"
                disabled={!row.artworkReady}
                onClick={() =>
                  setNfc({
                    orderId: row.orderId,
                    itemId: row.itemId,
                    serialNumber: nfc.serialNumber,
                    token: row.suggestedToken,
                    url: row.suggestedUrl || (row.suggestedToken ? `https://www.celeventic.com/n/${row.suggestedToken}` : ""),
                  })
                }
              >
                {row.reference} · {row.itemId.slice(0, 8)}
              </Button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Input
            value={nfc.serialNumber}
            onChange={(e) => setNfc({ ...nfc, serialNumber: e.target.value })}
            placeholder={t("celeyou.admin_nfc_serial")}
          />
          <Input
            value={nfc.token}
            onChange={(e) =>
              setNfc({
                ...nfc,
                token: e.target.value,
                url: e.target.value ? `https://www.celeventic.com/n/${e.target.value}` : nfc.url,
              })
            }
            placeholder={t("celeyou.admin_nfc_token")}
          />
          <Input
            value={nfc.url}
            onChange={(e) => setNfc({ ...nfc, url: e.target.value })}
            placeholder="https://www.celeventic.com/n/token"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (!nfc.url) return;
              void navigator.clipboard.writeText(nfc.url).then(() => setNfcMessage(nfc.url));
            }}
          >
            {t("celeyou.admin_nfc_copy")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void writeCeleCardNfcUrl(nfc.url).then((result) =>
                setNfcMessage(result.ok ? nfc.url : result.reason)
              );
            }}
          >
            {t("celeyou.admin_nfc_write")}
          </Button>
          <Button
            type="button"
            disabled={!nfc.orderId || !nfc.itemId}
            onClick={() => {
              void post({
                action: "program_nfc",
                orderId: nfc.orderId,
                itemId: nfc.itemId,
                serialNumber: nfc.serialNumber,
                nfcPublicToken: nfc.token,
                nfcDestinationUrl: nfc.url,
              }).then((payload) => {
                if (payload.success && payload.data?.activationCode) {
                  setActivationNotice(payload.data.activationCode);
                }
              });
            }}
          >
            {t("celeyou.admin_program_nfc")}
          </Button>
        </div>
        {nfc.orderId ? (
          <p className="text-xs text-slate-500">
            {nfc.orderId} · {nfc.itemId}
          </p>
        ) : null}
        {nfcMessage ? <p className="text-xs text-slate-600">{nfcMessage}</p> : null}
        {activationNotice ? (
          <p className="rounded-xl bg-amber-50 p-3 text-sm">
            {t("celeyou.admin_nfc_code")}: <span className="font-mono font-semibold">{activationNotice}</span>
          </p>
        ) : null}
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Manual shipment record</h2>
        <div className="flex flex-wrap gap-2">
          <Input
            value={shipment.orderId}
            onChange={(e) => setShipment({ ...shipment, orderId: e.target.value })}
            placeholder="Order id"
          />
          <Input
            value={shipment.trackingNumber}
            onChange={(e) => setShipment({ ...shipment, trackingNumber: e.target.value })}
            placeholder="Tracking number"
          />
          <Input
            value={shipment.courierName}
            onChange={(e) => setShipment({ ...shipment, courierName: e.target.value })}
            placeholder="Courier or manual"
          />
          <Button
            type="button"
            onClick={() =>
              void post({
                action: "record_shipment",
                orderId: shipment.orderId,
                trackingNumber: shipment.trackingNumber || null,
                courierName: shipment.courierName || null,
              })
            }
          >
            Record shipment
          </Button>
        </div>
      </section>

      <section>
        <h2 className="font-semibold">Orders</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {data.orders.map((order) => (
            <li key={order.id} className="rounded-xl border p-3">
              {order.reference} · {order.paymentState} · {order.fulfillmentState} · {order.id}
              <ul className="mt-2 text-xs text-slate-600">
                {order.items.map((item) => (
                  <li key={item.id}>
                    {item.sku} · {item.name} · item {item.id}
                    {item.serialNumber ? ` · ${item.serialNumber}` : ""}
                    {item.artworkApproved ? ` · ${t("celeyou.artwork_approved")}` : ""}
                    {item.personalizationRequired && !item.artworkApproved ? ` · ${t("celeyou.admin_artwork_pending")}` : ""}
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex flex-wrap gap-2">
                {[
                  "ARTWORK_APPROVED",
                  "PRODUCTION",
                  "NFC_PROGRAMMING",
                  "DEVICE_ASSIGNMENT",
                  "QC",
                  "READY_FOR_DISPATCH",
                  "DISPATCHED",
                  "IN_TRANSIT",
                  "OUT_FOR_DELIVERY",
                  "DELIVERED",
                ].map((next) => {
                  const artworkBlocked =
                    next === "PRODUCTION" &&
                    order.items.some((item) => item.personalizationRequired && !item.artworkApproved);
                  return (
                    <Button
                      key={next}
                      type="button"
                      variant="outline"
                      disabled={artworkBlocked}
                      onClick={() => void post({ action: "advance", orderId: order.id, next, verifiedEvent: true })}
                    >
                      {next}
                    </Button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-semibold">Returns and warranty</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {data.afterSales.map((row) => (
            <li key={row.id} className="rounded-xl border p-3">
              {row.kind} · {row.status} · {row.reason}
              <div className="mt-2 flex gap-2">
                <Button type="button" variant="outline" onClick={() => void post({ action: "resolve_after_sales", caseId: row.id, status: "APPROVED" })}>
                  Approve
                </Button>
                <Button type="button" variant="outline" onClick={() => void post({ action: "resolve_after_sales", caseId: row.id, status: "REJECTED" })}>
                  Reject
                </Button>
                <Button type="button" variant="outline" onClick={() => void post({ action: "resolve_after_sales", caseId: row.id, status: "CLOSED" })}>
                  Close
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-sm">
        Low stock rows: {data.lowStock.length}. Confirmed sales GH₵{(data.margin.confirmedSalesMinor / 100).toFixed(2)}.
      </p>
    </div>
  );
}
