"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeHardwareProductField } from "@/lib/celeyou-hardware/product-copy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ArtworkView = {
  version: number;
  frontPreview: string;
  backPreview: string;
  qrDestination: string | null;
  nfcDestination: string | null;
  qrReadable: boolean;
  approved: boolean;
};

type TrackedOrder = {
  reference: string;
  paymentState: string;
  fulfillmentState: string;
  milestone: string;
  totalMinor: number;
  returnEligible: boolean;
  activationInstructions: string | null;
  items: Array<{
    id: string;
    productId?: string;
    name: string;
    quantity: number;
    artworkApproved: boolean;
    artwork: ArtworkView | null;
    personalization: {
      displayName: string;
      cardholderName: string;
      title: string;
      company: string;
      photoUrl: string | null;
    } | null;
  }>;
  shipments: Array<{
    state: string;
    trackingNumber: string | null;
    courierName: string | null;
    estimateLabel: string;
    liveGps: false;
    events: Array<{ at: string; label: string }>;
  }>;
};

export function CeleYouHardwareOrderTrackClient({ reference }: { reference: string }) {
  const { t } = useLocale();
  const params = useSearchParams();
  const { data: session } = useSession();
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [secret, setSecret] = useState(params.get("t") ?? "");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [qrDestination, setQrDestination] = useState("https://www.celeventic.com/u/");
  const [nfcDestination, setNfcDestination] = useState("https://www.celeventic.com/n/");

  async function load(nextSecret = secret, nextEmail = email) {
    const q = new URLSearchParams();
    if (nextSecret) q.set("t", nextSecret);
    if (nextEmail) q.set("email", nextEmail);
    const paymentReference = params.get("reference") || params.get("paymentReference");
    if (paymentReference) q.set("paymentReference", paymentReference);
    const res = await fetch(`/api/celeyou/hardware/orders/${encodeURIComponent(reference)}?${q}`);
    const payload = await res.json();
    if (!payload.success) {
      setOrder(null);
      setError(payload.error || "Not found");
      return;
    }
    setError(null);
    setOrder(payload.data);
    const latest = payload.data.items.find((item: TrackedOrder["items"][number]) => item.artwork)?.artwork;
    if (latest?.qrDestination) setQrDestination(latest.qrDestination);
    if (latest?.nfcDestination) setNfcDestination(latest.nfcDestination);
  }

  useEffect(() => {
    void load();
    // Initial lookup uses the checkout credential or a signed-in owner session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, reference]);

  async function openCase(kind: "RETURN" | "WARRANTY") {
    const res = await fetch("/api/celeyou/hardware/after-sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reference,
        kind,
        reason: `${kind} requested from tracking`,
        trackingSecret: secret || null,
        email: email || null,
      }),
    });
    const payload = await res.json();
    setError(payload.success ? null : payload.error);
  }

  function artworkPreview(item: TrackedOrder["items"][number]) {
    const name = item.personalization?.cardholderName || item.personalization?.displayName || item.name;
    return {
      frontPreview: `front:${name}|${item.personalization?.title ?? ""}|${item.personalization?.company ?? ""}`,
      backPreview: `back:${qrDestination}|${nfcDestination}`,
    };
  }

  async function saveArtwork(item: TrackedOrder["items"][number], approve: boolean) {
    const preview = artworkPreview(item);
    const saveRes = await fetch(`/api/celeyou/hardware/orders/${encodeURIComponent(reference)}/artwork`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save",
        itemId: item.id,
        qrDestination,
        nfcDestination,
        frontPreview: preview.frontPreview,
        backPreview: preview.backPreview,
        trackingSecret: secret || null,
        email: email || null,
      }),
    });
    const saved = await saveRes.json();
    if (!saved.success) {
      setError(saved.error);
      return;
    }
    if (approve) {
      const approveRes = await fetch(`/api/celeyou/hardware/orders/${encodeURIComponent(reference)}/artwork`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approve",
          itemId: item.id,
          trackingSecret: secret || null,
          email: email || null,
        }),
      });
      const approved = await approveRes.json();
      if (!approved.success) {
        setError(approved.error);
        return;
      }
    }
    await load();
  }

  const canReviewArtwork = Boolean(session?.user || secret);

  if (!order) {
    return (
      <div className="mx-auto max-w-3xl space-y-3 px-4 py-8">
        <h1 className="font-display text-3xl font-bold">{t("celeyou.track_title")}</h1>
        <p className="text-xs text-slate-500">{t("celeyou.track_guest")}</p>
        <Input value={secret} onChange={(e) => setSecret(e.target.value)} placeholder={t("celeyou.track_secret")} />
        <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("celeyou.checkout_email")} />
        <Button type="button" onClick={() => void load()}>
          {t("celeyou.track_lookup")}
        </Button>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </div>
    );
  }

  const artworkOpen =
    order.paymentState === "CONFIRMED" &&
    (order.fulfillmentState === "PERSONALIZATION_PENDING" || order.fulfillmentState === "ARTWORK_APPROVED");

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-8">
      <h1 className="font-display text-3xl font-bold">{t("celeyou.track_title")}</h1>
      <p className="text-xs text-slate-500">{t("celeyou.track_guest")}</p>
      <p className="font-semibold">{order.reference}</p>
      <p>{order.milestone}</p>
      <p>
        {order.paymentState} · GH₵{(order.totalMinor / 100).toFixed(2)}
      </p>
      <ul className="space-y-2 text-sm">
        {order.items.map((item) => (
          <li key={item.id} className="rounded-xl border p-3">
            <p>
              {localizeHardwareProductField(item.productId || item.name, "name", item.name, t)} × {item.quantity}
            </p>
            {item.personalization ? (
              <p className="text-xs text-slate-500">
                {item.personalization.cardholderName || item.personalization.displayName}
              </p>
            ) : null}
            {item.personalization && item.artworkApproved ? (
              <p className="mt-2 text-xs text-emerald-700">{t("celeyou.artwork_approved")}</p>
            ) : null}
            {item.personalization && !item.artworkApproved && order.paymentState === "CONFIRMED" ? (
              <p className="mt-2 text-xs text-amber-700">{t("celeyou.artwork_pending")}</p>
            ) : null}
            {item.artwork ? (
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase">{t("celeyou.studio_preview_front")}</p>
                  <p className="mt-2 font-semibold">
                    {item.personalization?.cardholderName || item.personalization?.displayName || item.name}
                  </p>
                  <p className="text-xs text-slate-600">{item.personalization?.title}</p>
                  <p className="text-xs text-slate-600">{item.personalization?.company}</p>
                  <p className="mt-1 text-[11px] text-slate-500">{item.artwork.frontPreview}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase">{t("celeyou.studio_preview_back")}</p>
                  <p className="mt-2 text-xs">{item.artwork.qrDestination}</p>
                  <p className="text-xs">{item.artwork.nfcDestination}</p>
                  <p className="text-xs text-slate-500">{t("celeyou.studio_artwork_size")}</p>
                </div>
              </div>
            ) : null}
            {canReviewArtwork && item.personalization && artworkOpen ? (
              <div className="mt-2 space-y-2">
                <label className="block text-xs">
                  {t("celeyou.artwork_qr")}
                  <Input value={qrDestination} onChange={(e) => setQrDestination(e.target.value)} />
                </label>
                <label className="block text-xs">
                  {t("celeyou.artwork_nfc")}
                  <Input value={nfcDestination} onChange={(e) => setNfcDestination(e.target.value)} />
                </label>
                <p className="text-xs text-slate-500">{t("celeyou.studio_artwork_size")}</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => void saveArtwork(item, false)}>
                    {t("celeyou.artwork_save")}
                  </Button>
                  <Button type="button" onClick={() => void saveArtwork(item, true)}>
                    {t("celeyou.studio_approve")}
                  </Button>
                </div>
              </div>
            ) : null}
            {item.personalization && !artworkOpen && order.paymentState === "CONFIRMED" ? (
              <p className="mt-2 text-xs text-slate-500">{t("celeyou.artwork_locked")}</p>
            ) : null}
          </li>
        ))}
      </ul>
      {order.activationInstructions ? <p className="text-sm">{order.activationInstructions}</p> : null}
      <ul className="space-y-2 text-sm">
        {order.shipments.map((shipment, index) => (
          <li key={`${shipment.state}-${index}`} className="rounded-xl bg-slate-50 p-3">
            <p>
              {shipment.state} · {shipment.courierName || "Manual fulfillment"}
            </p>
            <p className="text-xs text-slate-500">{shipment.estimateLabel}</p>
            {shipment.trackingNumber ? <p>{shipment.trackingNumber}</p> : null}
            <p className="text-xs">{t("celeyou.pdp_delivery")}</p>
          </li>
        ))}
      </ul>
      {order.returnEligible ? (
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => void openCase("RETURN")}>
            {t("celeyou.track_return")}
          </Button>
          <Button type="button" variant="outline" onClick={() => void openCase("WARRANTY")}>
            {t("celeyou.track_warranty")}
          </Button>
        </div>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
