"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export function SaveProductButton({ productId }: { productId: string }) {
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch(`/api/commerce/saved?page=1`);
      if (res.status === 401) return;
      const d = await res.json();
      if (d.success) {
        setSaved(Boolean(d.data.items?.some((i: { product: { id: string } }) => i.product.id === productId)));
      }
    })();
  }, [productId]);

  async function toggle() {
    setBusy(true);
    setMsg(null);
    if (saved) {
      const res = await fetch(`/api/commerce/saved?productId=${encodeURIComponent(productId)}`, {
        method: "DELETE",
      });
      setBusy(false);
      if (res.status === 401) {
        setMsg("Sign in to manage saved products");
        return;
      }
      if (!res.ok) {
        setMsg("Could not remove this saved product");
        return;
      }
      setSaved(false);
      return;
    }
    const res = await fetch("/api/commerce/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    });
    const d = await res.json();
    setBusy(false);
    if (res.status === 401) {
      setMsg("Sign in to save products");
      return;
    }
    if (!res.ok) {
      setMsg(d.error || "Could not save");
      return;
    }
    setSaved(true);
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="outline"
        className="min-h-[44px] w-full"
        disabled={busy}
        onClick={() => void toggle()}
      >
        {saved ? "Remove from saved" : "Save product"}
      </Button>
      {msg ? <p className="text-xs text-slate-500">{msg}</p> : null}
    </div>
  );
}
