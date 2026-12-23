"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/i18n/locale-provider";

export function FulfillSandboxSaleButton({ checkoutId }: { checkoutId: string }) {
  const { t } = useLocale();
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function fulfill() {
    setBusy(true);
    setMessage(null);
    const response = await fetch(`/api/commerce/sandbox-checkouts/${checkoutId}/fulfill`, { method: "POST" });
    const body = (await response.json().catch(() => null)) as { error?: string; alreadyFulfilled?: boolean } | null;
    setBusy(false);
    if (!response.ok) {
      setMessage(body?.error ?? t("dashboard.mkt_fulfill_fail"));
      return;
    }
    setMessage(body?.alreadyFulfilled ? t("dashboard.mkt_already_fulfilled") : t("dashboard.mkt_marked_fulfilled"));
    router.refresh();
  }

  return (
    <div className="mt-2">
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void fulfill()}>
        {busy ? t("dashboard.mkt_marking") : t("dashboard.mkt_mark_fulfilled")}
      </Button>
      {message ? <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{message}</p> : null}
    </div>
  );
}
