"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function PlaceUnpaidOrderButton({
  productId,
  variantId,
}: {
  productId: string;
  variantId: string;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);

  async function place() {
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/commerce/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, variantId, quantity: 1 }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.status === 401) {
      setMessage("Sign in to save an unpaid order. No payment is taken.");
      return;
    }
    if (!res.ok) {
      setMessage(typeof data.error === "string" ? data.error : "The order was not saved.");
      return;
    }
    setOrderId(data.order?.id ?? null);
    setMessage("Saved as an unpaid order. No payment was taken and stock was not reserved.");
  }

  return (
    <div className="space-y-2">
      <Button type="button" className="min-h-[44px] w-full" disabled={busy} onClick={() => void place()}>
        {busy ? "Saving order" : "Save unpaid order"}
      </Button>
      {message ? <p className="text-xs text-slate-600 dark:text-slate-300">{message}</p> : null}
      {orderId ? (
        <Link href="/shop/orders" className="text-xs font-semibold text-teal-700">
          View unpaid orders
        </Link>
      ) : null}
    </div>
  );
}
