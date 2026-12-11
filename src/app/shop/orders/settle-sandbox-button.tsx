"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function SettleSandboxButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function settle() {
    setBusy(true);
    setMessage(null);
    const res = await fetch(`/api/commerce/orders/${orderId}/sandbox-checkout`, { method: "POST" });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMessage(typeof body.error === "string" ? body.error : "Sandbox checkout did not settle.");
      return;
    }
    setMessage("Settled on the sandbox ledger. Stock was sold. No payment provider was called.");
    router.refresh();
  }

  return (
    <div className="mt-3 space-y-1">
      <Button type="button" className="min-h-[44px] w-full" disabled={busy} onClick={() => void settle()}>
        Settle in sandbox
      </Button>
      {message ? <p className="text-xs text-slate-600">{message}</p> : null}
    </div>
  );
}
