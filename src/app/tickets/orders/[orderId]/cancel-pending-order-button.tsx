"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function CancelPendingOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function cancel() {
    setBusy(true);
    setMessage(null);
    const res = await fetch(`/api/tickets/orders/${orderId}/cancel`, { method: "POST" });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMessage(typeof body.error === "string" ? body.error : "Could not cancel this reservation");
      return;
    }
    setMessage("Reservation cancelled. No payment was taken or refunded.");
    router.refresh();
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="outline"
        className="min-h-[44px] w-full"
        disabled={busy}
        onClick={() => void cancel()}
      >
        Cancel unpaid reservation
      </Button>
      <p className="text-xs text-slate-500">
        This returns the reserved quantity. It does not take payment or issue a refund.
      </p>
      {message ? <p className="text-xs text-slate-600">{message}</p> : null}
    </div>
  );
}
