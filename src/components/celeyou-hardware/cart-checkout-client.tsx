"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeHardwareProductField } from "@/lib/celeyou-hardware/product-copy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PaymentMethodPicker } from "@/components/payments/payment-method-picker";
import type { CheckoutMethodId } from "@/lib/payments/checkout-methods";

type CartPayload = {
  cart: {
    items: Array<{ id: string; productId: string; name?: string; quantity: number; unitPriceMinor: number }>;
    promoCode: string | null;
    deliveryMethodId: string | null;
  } | null;
  quote: {
    subtotalMinor: number;
    discountMinor: number;
    deliveryMinor: number;
    taxMinor: number;
    totalMinor: number;
  } | null;
  deliveryMethods?: Array<{ id: string; name: string; priceMinor: number }>;
};

export function CeleYouHardwareCartClient({ checkout = false }: { checkout?: boolean }) {
  const { t } = useLocale();
  const [data, setData] = useState<CartPayload | null>(null);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [region, setRegion] = useState("Greater Accra");
  const [city, setCity] = useState("Accra");
  const [gps, setGps] = useState("");
  const [promo, setPromo] = useState("");
  const [method, setMethod] = useState<CheckoutMethodId | "">("");
  const [walletPin, setWalletPin] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [corporate, setCorporate] = useState(false);

  async function refresh() {
    const res = await fetch("/api/celeyou/hardware/cart");
    const payload = await res.json();
    setData(payload.data);
    setPromo(payload.data?.cart?.promoCode ?? "");
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function patch(body: Record<string, unknown>) {
    const res = await fetch("/api/celeyou/hardware/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await res.json();
    if (!payload.success) setMessage(payload.error);
    await refresh();
  }

  async function pay(wallet: boolean) {
    if (!data?.quote) return;
    const res = await fetch("/api/celeyou/hardware/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        phone,
        kind: corporate ? "corporate" : "guest",
        method,
        clientTotalMinor: data.quote.totalMinor,
        payWithWallet: wallet,
        walletPin: wallet ? walletPin : null,
        address: {
          recipientName: name,
          recipientPhone: phone,
          recipientEmail: email,
          ghanaPostGps: gps || null,
          region,
          city,
          town: null,
          landmark: null,
          mapPin: null,
          instructions: null,
        },
      }),
    });
    const payload = await res.json();
    if (payload.data?.authorizationUrl) {
      window.location.href = payload.data.authorizationUrl;
      return;
    }
    if (payload.data?.order?.reference && payload.data?.trackingSecret) {
      const secret = payload.data.trackingSecret as string;
      window.location.href = `/celeyou/shop/orders/${payload.data.order.reference}?t=${encodeURIComponent(secret)}`;
      return;
    }
    setMessage(payload.error || payload.data?.wallet?.reason || payload.data?.paymentError || "Checkout failed");
  }

  const items = data?.cart?.items ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <h1 className="font-display text-3xl font-bold">{checkout ? t("celeyou.cart_checkout") : t("celeyou.shop_cart")}</h1>
      <p className="text-xs text-slate-500">{t("celeyou.checkout_server_total")}</p>
      {!items.length ? <p>{t("celeyou.cart_empty")}</p> : null}
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm">
            <span>
              {localizeHardwareProductField(item.productId, "name", item.name || item.productId, t)} × {item.quantity}
            </span>
            <span>GH₵{(item.unitPriceMinor / 100).toFixed(2)}</span>
            {!checkout ? (
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => void patch({ itemId: item.id, quantity: item.quantity + 1 })}>
                  +
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    void patch(item.quantity <= 1 ? { removeItemId: item.id } : { itemId: item.id, quantity: item.quantity - 1 })
                  }
                >
                  −
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {!checkout && items.length ? (
        <div className="flex flex-wrap gap-2">
          <Input value={promo} onChange={(e) => setPromo(e.target.value)} placeholder={t("celeyou.cart_promo")} />
          <Button type="button" variant="outline" onClick={() => void patch({ promoCode: promo || null })}>
            {t("celeyou.cart_apply")}
          </Button>
          <select
            className="min-h-11 rounded-xl border px-3 text-sm"
            value={data?.cart?.deliveryMethodId ?? "standard"}
            onChange={(e) => void patch({ deliveryMethodId: e.target.value })}
          >
            {(data?.deliveryMethods ?? []).map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      {data?.quote ? (
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between">
            <dt>{t("celeyou.cart_subtotal")}</dt>
            <dd>GH₵{(data.quote.subtotalMinor / 100).toFixed(2)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>{t("celeyou.cart_delivery")}</dt>
            <dd>GH₵{(data.quote.deliveryMinor / 100).toFixed(2)}</dd>
          </div>
          <div className="flex justify-between font-semibold">
            <dt>{t("celeyou.cart_total")}</dt>
            <dd>GH₵{(data.quote.totalMinor / 100).toFixed(2)}</dd>
          </div>
        </dl>
      ) : null}
      {!checkout ? (
        <Link href="/celeyou/shop/checkout">
          <Button type="button">{t("celeyou.cart_checkout")}</Button>
        </Link>
      ) : (
        <div className="space-y-3">
          <p className="text-sm">{t("celeyou.checkout_guest")}</p>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("celeyou.checkout_name")} />
          <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("celeyou.checkout_email")} />
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t("celeyou.checkout_phone")} />
          <Input value={region} onChange={(e) => setRegion(e.target.value)} placeholder={t("celeyou.checkout_region")} />
          <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder={t("celeyou.checkout_city")} />
          <Input value={gps} onChange={(e) => setGps(e.target.value)} placeholder={t("celeyou.checkout_gps")} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={corporate} onChange={(e) => setCorporate(e.target.checked)} />
            {t("celeyou.corporate_bulk")}
          </label>
          <p className="text-sm">{t("celeyou.checkout_paystack")}</p>
          <PaymentMethodPicker value={method} onChange={setMethod} />
          <Button type="button" onClick={() => void pay(false)}>
            {t("celeyou.cart_checkout")}
          </Button>
          <p className="text-sm">{t("celeyou.checkout_wallet")}</p>
          <p className="text-xs text-slate-500">{t("celeyou.checkout_wallet_blocked")}</p>
          <Input
            value={walletPin}
            onChange={(e) => setWalletPin(e.target.value)}
            placeholder={t("celeyou.checkout_pin")}
            type="password"
          />
          <Button type="button" variant="outline" onClick={() => void pay(true)}>
            {t("celeyou.checkout_wallet")}
          </Button>
        </div>
      )}
      {message ? <p className="text-sm text-red-700">{message}</p> : null}
    </div>
  );
}
