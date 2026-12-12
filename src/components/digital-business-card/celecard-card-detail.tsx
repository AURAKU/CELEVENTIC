"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DIGITAL_CARD_THEMES } from "@/lib/digital-business-card/themes";
import { CELECARD_BIO_MAX_CHARS, clipCeleCardBio } from "@/lib/digital-business-card/types";

type Detail = {
  card: {
    id: string;
    cardholderName: string;
    email: string | null;
    slug: string;
    publicProfileUrl: string;
    canonicalUrl: string;
    qrImageSrc: string;
    cardImageSrc: string;
    subscriptionStatus: string;
    activationStatus: string;
    publicationStatus: string;
    expirationDate: string | null;
    lifecycle: string;
    administrativeRestrictions: string[];
    unclaimed: boolean;
  };
  owner: { id: string | null; name: string; email: string | null; unclaimed?: boolean } | null;
  designs: { id: string; label: string; themeId: string; status: string; createdAt: string }[];
  payments?: {
    id: string;
    reference: string;
    status: string;
    amount: number;
    currency: string;
    createdAt: string;
    planId: string | null;
    planLabel: string | null;
  }[];
  paymentTotal?: number;
  paymentPage?: number;
  paymentPages?: number;
  entitlements: {
    id: string;
    kind: string;
    planId: string | null;
    months: number | null;
    startsAt: string;
    expiresAt: string;
    reason: string;
    grantedByUserId: string;
    approvalRef: string | null;
    createdAt: string;
  }[];
  invites: { id: string; email: string; expiresAt: string; consumedAt: string | null }[];
  connections: { id: string; visitorName: string; status: string; createdAt: string }[];
  activity: { id: string; kind: string; createdAt: string }[];
  privacy: { accessCodeCount: number; accessGrantCount: number; accessRequestCount: number; connectionCount: number };
  sharing: {
    publicUrl: string;
    canonicalUrl: string;
    qrImageSrc: string;
    qrPngSrc?: string;
    qrSvgSrc?: string;
    cardImageSrc: string;
  };
  nfc?: {
    devices: {
      id: string;
      name: string;
      status: string;
      nfcUrl: string;
      tapCount: number;
      lastTapAt: string | null;
      createdAt: string;
    }[];
    activeDevice: { id: string; status: string; nfcUrl: string } | null;
    deviceTotal?: number;
    devicePage?: number;
    devicePages?: number;
  };
  profile: {
    displayName: string;
    title: string | null;
    company: string | null;
    bio: string | null;
    email: string | null;
    phone: string | null;
    website: string | null;
    themeId: string;
  };
};

const TABS = ["Overview", "Card Designs", "Subscription", "Sharing", "Connections", "Activity", "Support"] as const;

export function CeleCardCardDetail({ cardId }: { cardId: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [data, setData] = useState<Detail | null>(null);
  const [reason, setReason] = useState("");
  const [planId, setPlanId] = useState("monthly");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [profile, setProfile] = useState({
    displayName: "",
    title: "",
    company: "",
    bio: "",
    email: "",
    phone: "",
    website: "",
    themeId: "elegant-frost",
  });
  const [saved, setSaved] = useState<string | null>(null);
  const [paymentPage, setPaymentPage] = useState(1);
  const [devicePage, setDevicePage] = useState(1);

  const load = useCallback(async () => {
    const res = await fetch(
      `/api/admin/celecard/cards/${cardId}?paymentPage=${paymentPage}&devicePage=${devicePage}`
    );
    const payload = await res.json().catch(() => ({}));
    if (payload.success) {
      const next = payload.data as Detail;
      setData(next);
      const returnedPage = Number(next.paymentPage ?? paymentPage);
      setPaymentPage((current) => (current === returnedPage ? current : returnedPage));
      const returnedDevicePage = Number(next.nfc?.devicePage ?? devicePage);
      setDevicePage((current) => (current === returnedDevicePage ? current : returnedDevicePage));
      if (next.profile) {
        setProfile({
          displayName: next.profile.displayName || "",
          title: next.profile.title || "",
          company: next.profile.company || "",
          bio: next.profile.bio || "",
          email: next.profile.email || "",
          phone: next.profile.phone || "",
          website: next.profile.website || "",
          themeId: next.profile.themeId || "elegant-frost",
        });
      }
    } else setError(payload.error || "Could not load this card.");
  }, [cardId, paymentPage, devicePage]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(action: string, extra?: Record<string, unknown>) {
    if ((action === "deactivate" || action === "suspend") && !window.confirm("This changes public availability. Continue?")) {
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/admin/celecard/cards/${cardId}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reason, planId, ...extra }),
    });
    const payload = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(payload.error || "Action failed");
      return;
    }
    await load();
  }

  async function saveProfile() {
    setBusy(true);
    setError(null);
    setSaved(null);
    const res = await fetch(`/api/admin/celecard/cards/${cardId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: profile.displayName.trim(),
        title: profile.title.trim() || null,
        company: profile.company.trim() || null,
        bio: clipCeleCardBio(profile.bio.trim()) || null,
        email: profile.email.trim() || null,
        phone: profile.phone.trim() || null,
        website: profile.website.trim() || null,
        themeId: profile.themeId,
      }),
    });
    const payload = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(payload.error || "Could not save this card.");
      return;
    }
    setSaved("Card profile saved. Public URL and QR destination are unchanged.");
    await load();
  }

  if (!data) return <p className="text-sm text-slate-500">{error || "Loading card…"}</p>;
  const card = data.card;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0B8A83]">CeleYou</p>
        <h1 className="font-display text-3xl font-bold text-slate-900">{card.cardholderName}</h1>
        <p className="text-sm text-slate-600">{card.email} · {card.slug}</p>
      </div>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`rounded-full px-3 py-1 text-sm ${tab === item ? "bg-[#0B8A83] text-white" : "bg-slate-100"}`}
          >
            {item}
          </button>
        ))}
      </div>

      {tab === "Overview" ? (
        <section className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2">
          <p>Lifecycle: {card.lifecycle}</p>
          <p>Activation: {card.activationStatus}</p>
          <p>Publication: {card.publicationStatus}</p>
          <p>Subscription: {card.subscriptionStatus}</p>
          <p>Expiry: {card.expirationDate ? new Date(card.expirationDate).toLocaleDateString() : "None"}</p>
          <p>Restrictions: {card.administrativeRestrictions.join(", ") || "None"}</p>
          <p>Owner: {data.owner?.name} {data.owner?.unclaimed ? "(unclaimed)" : ""}</p>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button asChild variant="outline"><a href={card.publicProfileUrl} target="_blank" rel="noreferrer">Preview Card</a></Button>
            <Button asChild variant="outline"><a href={`/admin/celeyou/production/workstation?cardId=${encodeURIComponent(card.id)}`}>Open in NFC Workstation</a></Button>
            <Button disabled={busy} onClick={() => act("activate")}>Activate</Button>
            <Button disabled={busy} variant="outline" onClick={() => act("deactivate")}>Deactivate</Button>
            <Button disabled={busy} variant="outline" onClick={() => act("reactivate")}>Reactivate</Button>
            <Button disabled={busy} variant="outline" onClick={() => act("suspend")}>Suspend</Button>
            <Button disabled={busy} variant="outline" onClick={() => act("unsuspend")}>Unsuspend</Button>
          </div>
          <div className="sm:col-span-2 space-y-3 border-t pt-4">
            <p className="text-sm font-semibold">Edit cardholder profile</p>
            <p className="text-xs text-slate-500">
              Saves through Command Center. Changing the look does not change the public URL or QR destination.
            </p>
            {saved ? <p className="text-sm text-[#0B8A83]">{saved}</p> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <Input value={profile.displayName} onChange={(e) => setProfile((p) => ({ ...p, displayName: e.target.value }))} placeholder="Display name" />
              <Input value={profile.title} onChange={(e) => setProfile((p) => ({ ...p, title: e.target.value }))} placeholder="Title" />
              <Input value={profile.company} onChange={(e) => setProfile((p) => ({ ...p, company: e.target.value }))} placeholder="Company" />
              <Input value={profile.email} onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} placeholder="Email" />
              <Input value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} placeholder="Phone" />
              <Input value={profile.website} onChange={(e) => setProfile((p) => ({ ...p, website: e.target.value }))} placeholder="Website" />
              <select
                className="rounded-md border px-3 py-2 sm:col-span-2"
                value={profile.themeId}
                onChange={(e) => setProfile((p) => ({ ...p, themeId: e.target.value }))}
              >
                {DIGITAL_CARD_THEMES.map((theme) => (
                  <option key={theme.id} value={theme.id}>
                    {theme.name}
                  </option>
                ))}
              </select>
              <Textarea
                className="sm:col-span-2"
                value={profile.bio}
                onChange={(e) => setProfile((p) => ({ ...p, bio: clipCeleCardBio(e.target.value) }))}
                placeholder="About"
                maxLength={CELECARD_BIO_MAX_CHARS}
                rows={4}
              />
            </div>
            <Button disabled={busy || profile.displayName.trim().length < 2} onClick={() => void saveProfile()}>
              Save profile
            </Button>
          </div>
        </section>
      ) : null}

      {tab === "Card Designs" ? (
        <section className="rounded-2xl border bg-white p-5">
          <Button disabled={busy} onClick={() => act("duplicate_design")}>Duplicate Design</Button>
          <ul className="mt-3 space-y-2 text-sm">
            {data.designs.map((row) => (
              <li key={row.id}>{row.label} · {row.themeId} · {row.status}</li>
            ))}
            {!data.designs.length ? <li>No saved designs yet.</li> : null}
          </ul>
        </section>
      ) : null}

      {tab === "Subscription" ? (
        <section className="space-y-3 rounded-2xl border bg-white p-5">
          <p className="text-sm text-slate-600">
            Payment history is not rewritten here. Entitlements are recorded on a separate ledger.
            Complimentary, promotional, and manual activation skip Paystack for the selected customer.
            Paid terms still run until expiry and cannot be cancelled.
          </p>
          <select className="rounded-md border px-3 py-2" value={planId} onChange={(e) => setPlanId(e.target.value)}>
            <option value="monthly">Monthly</option>
            <option value="quarter">3 months</option>
            <option value="half">6 months</option>
            <option value="yearly">Yearly</option>
          </select>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for entitlement or subscription change" />
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => act("extend")}>Extend Subscription</Button>
            <Button disabled={busy} variant="outline" onClick={() => act("change_plan")}>Change Plan</Button>
            <Button disabled={busy} variant="outline" onClick={() => act("complimentary")}>Complimentary</Button>
            <Button disabled={busy} variant="outline" onClick={() => act("promotional")}>Promotional</Button>
            <Button disabled={busy} variant="outline" onClick={() => act("remind_renewal")}>Send renewal reminder</Button>
          </div>
          <ul className="space-y-2 text-sm">
            {data.entitlements.map((row) => (
              <li key={row.id}>
                {row.kind} · {row.planId} · {row.months} months · {row.reason}
              </li>
            ))}
            {!data.entitlements.length ? <li>No manual entitlements.</li> : null}
          </ul>
          <div className="border-t border-slate-100 pt-3">
            <p className="text-sm font-semibold">Payment history</p>
            <p className="mb-2 text-xs text-slate-500">
              {(data.paymentTotal ?? data.payments?.length ?? 0)} Paystack records for this card. Failed charges stay failed until a verified success arrives.
            </p>
            <ul className="space-y-2 text-sm">
              {(data.payments ?? []).map((row) => (
                <li key={row.id}>
                  {row.status} · {row.currency} {row.amount} · {row.planLabel || row.planId || "plan"} · {row.reference}
                </li>
              ))}
              {(data.paymentTotal ?? 0) === 0 ? <li>No Paystack records yet.</li> : null}
              {(data.paymentTotal ?? 0) > 0 && !(data.payments ?? []).length ? <li>No Paystack records on this page.</li> : null}
            </ul>
            {(data.paymentPages ?? 1) > 1 ? (
              <p className="flex items-center gap-3 text-xs text-slate-500">
                <span>
                  Page {data.paymentPage ?? paymentPage} of {data.paymentPages}
                </span>
                <button
                  type="button"
                  className="font-semibold disabled:opacity-40"
                  disabled={(data.paymentPage ?? paymentPage) <= 1 || busy}
                  onClick={() => setPaymentPage((page) => Math.max(1, page - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="font-semibold disabled:opacity-40"
                  disabled={(data.paymentPage ?? paymentPage) >= (data.paymentPages ?? 1) || busy}
                  onClick={() => setPaymentPage((page) => page + 1)}
                >
                  Next
                </button>
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {tab === "Sharing" ? (
        <section className="space-y-4 rounded-2xl border bg-white p-5 text-sm">
          <p>Public URL: {data.sharing.publicUrl}</p>
          <p>Canonical QR: {data.sharing.canonicalUrl}</p>
          <p className="text-xs text-slate-500">
            Design edits keep this QR and NFC destination. Hardware tag UID is never used as login.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => navigator.clipboard.writeText(data.sharing.publicUrl)}>
              Copy Public URL
            </Button>
            <Button asChild variant="outline"><a href={data.sharing.qrPngSrc || data.sharing.qrImageSrc}>Download QR PNG</a></Button>
            {data.sharing.qrSvgSrc ? (
              <Button asChild variant="outline"><a href={data.sharing.qrSvgSrc}>Download QR SVG</a></Button>
            ) : null}
            <Button asChild variant="outline"><a href={data.sharing.cardImageSrc}>Shareable card image</a></Button>
          </div>
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <p className="font-medium text-slate-900">NFC cards</p>
            <p className="text-xs text-slate-500">
              Encode the NFC URL as an NDEF URL record. Chrome on Android can write from the owner studio. iPhone and desktop copy the link into an NFC writer.
            </p>
            <ul className="space-y-2">
              {(data.nfc?.deviceTotal ?? 0) === 0 ? <li>No NFC card registered yet.</li> : null}
              {(data.nfc?.deviceTotal ?? 0) > 0 && !(data.nfc?.devices ?? []).length ? (
                <li>No NFC cards on this page.</li>
              ) : null}
              {(data.nfc?.devices ?? []).map((device) => (
                <li key={device.id} className="rounded-xl border border-slate-200 px-3 py-2">
                  <p>{device.name} · {device.status} · {device.tapCount} taps</p>
                  <p className="break-all font-mono text-[11px] text-slate-500">{device.nfcUrl}</p>
                </li>
              ))}
            </ul>
            {(data.nfc?.devicePages ?? 1) > 1 ? (
              <p className="flex items-center gap-3 text-xs text-slate-500">
                <span>
                  Page {data.nfc?.devicePage ?? devicePage} of {data.nfc?.devicePages}
                </span>
                <button
                  type="button"
                  className="font-semibold disabled:opacity-40"
                  disabled={(data.nfc?.devicePage ?? devicePage) <= 1 || busy}
                  onClick={() => setDevicePage((page) => Math.max(1, page - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="font-semibold disabled:opacity-40"
                  disabled={(data.nfc?.devicePage ?? devicePage) >= (data.nfc?.devicePages ?? 1) || busy}
                  onClick={() => setDevicePage((page) => page + 1)}
                >
                  Next
                </button>
              </p>
            ) : null}
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for lost, replace, or revoke (required)" />
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} variant="outline" onClick={() => act("nfc_register")}>Register NFC</Button>
              <Button disabled={busy} variant="outline" onClick={() => act("nfc_pause")}>Pause</Button>
              <Button disabled={busy} variant="outline" onClick={() => act("nfc_resume")}>Resume</Button>
              <Button disabled={busy} variant="outline" onClick={() => act("nfc_lost")}>Mark lost</Button>
              <Button disabled={busy} variant="outline" onClick={() => act("nfc_replace")}>Replace</Button>
              <Button disabled={busy} variant="outline" onClick={() => act("nfc_revoke")}>Revoke</Button>
            </div>
          </div>
        </section>
      ) : null}

      {tab === "Connections" ? (
        <section className="rounded-2xl border bg-white p-5 text-sm">
          <p>Pending and recent requests: {data.privacy.connectionCount}</p>
          <ul className="mt-3 space-y-2">
            {data.connections.map((row) => (
              <li key={row.id}>{row.visitorName} · {row.status}</li>
            ))}
            {!data.connections.length ? <li>No connection requests.</li> : null}
          </ul>
        </section>
      ) : null}

      {tab === "Activity" ? (
        <section className="rounded-2xl border bg-white p-5 text-sm">
          <ul className="space-y-2">
            {data.activity.map((row) => (
              <li key={row.id}>{row.kind} · {new Date(row.createdAt).toLocaleString()}</li>
            ))}
            {!data.activity.length ? <li>No activity yet.</li> : null}
          </ul>
        </section>
      ) : null}

      {tab === "Support" ? (
        <section className="space-y-3 rounded-2xl border bg-white p-5 text-sm">
          <p>Access codes on file: {data.privacy.accessCodeCount} (values are not displayed).</p>
          <p>Access grants: {data.privacy.accessGrantCount}. Requests: {data.privacy.accessRequestCount}.</p>
          <p>Open invitations: {data.invites.filter((row) => !row.consumedAt).length}</p>
          <Button disabled={busy} onClick={() => act("send_invitation")}>Send Invitation</Button>
        </section>
      ) : null}
    </div>
  );
}
