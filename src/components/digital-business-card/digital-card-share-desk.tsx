"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Contact, Copy, CreditCard, Mail, Nfc, QrCode, Share2, WalletCards } from "lucide-react";
import { Button } from "@/components/ui/button";
import { detectNfcWriteSupport } from "@/lib/digital-business-card/nfc-capability";
import { writeCeleCardNfcUrl } from "@/lib/digital-business-card/nfc-write";
import { saveDigitalCardContact } from "@/lib/digital-business-card/save-contact";
import { CeleYouNameDropSetup } from "@/components/digital-business-card/celeyou-namedrop-setup";
import type { DigitalCardPublicPayload } from "@/lib/digital-business-card/types";
import {
  absoluteCeleYouLivePlateShareUrls,
  celeCardShareMessage,
  celeCardShareTitle,
  digitalCardWalletPath,
} from "@/lib/digital-business-card/share";
import { getCeleYouShareOrigin, sanitizePublicUrl } from "@/lib/app-url";
import { TAP_STUDIO_PATH } from "@/lib/celeyou-proximity/product";
import {
  CeleYouSmartShareEngine,
  COPY_PROFILE_LINK_CTA,
  copyCeleYouProfile,
  SAVE_CONTACT_CTA,
  SHARE_MY_CARD_CTA,
  SHARE_MY_CELEYOU,
  type ShareProfileInput,
} from "@/lib/celeyou-share/engine";
import { contactSaveHint } from "@/lib/celeyou-share/namedrop";
import { WALLET_PASS_CTA } from "@/lib/celeyou-share/wallet-pass";
import {
  celeYouEmailShareHref,
  celeYouPrintQrPngSrc,
  celeYouPrintQrSvgSrc,
  celeYouWhatsAppShareHref,
} from "@/lib/digital-business-card/share-channels";
import { usePersistLivePlateSnapshot } from "@/lib/digital-business-card/capture-live-plate";
import { celeYouEmailSignaturePlain } from "@/lib/celeyou-growth/signature";
import { CELEYOU_REFERRAL_COPY, celeYouInviteUrl, sanitizeReferralHandle } from "@/lib/celeyou-growth/referral";

export function DigitalCardShareDesk({
  profileUrl,
  presentUrl,
  shareUrl,
  nfcUrl,
  displayName,
  vcard,
  cardId,
  proximityDiscoverable = true,
  onProximityChange,
  /** Owner studio: share the published live plate, not an unsaved draft preview. */
  usePublishedPlate = false,
  /** Only persist captures when the on-screen plate matches the live activated card. */
  persistLivePlate = true,
}: {
  profileUrl: string;
  presentUrl: string;
  shareUrl: string;
  nfcUrl: string;
  displayName: string;
  vcard: DigitalCardPublicPayload;
  cardId?: string;
  proximityDiscoverable?: boolean;
  onProximityChange?: (value: boolean) => void;
  usePublishedPlate?: boolean;
  persistLivePlate?: boolean;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const [nfcMessage, setNfcMessage] = useState<string | null>(null);
  const [nfcBusy, setNfcBusy] = useState(false);
  const [discoverable, setDiscoverable] = useState(proximityDiscoverable);
  const [discoverBusy, setDiscoverBusy] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    setDiscoverable(proximityDiscoverable);
  }, [proximityDiscoverable]);
  usePersistLivePlateSnapshot(
    persistLivePlate ? cardId || vcard.id : null,
    [vcard.themeId, vcard.avatarUrl, vcard.displayName, vcard.title, vcard.company].join("|")
  );
  const nfc = useMemo(() => detectNfcWriteSupport(), []);
  const engine = useMemo(() => new CeleYouSmartShareEngine(), []);
  const origin = getCeleYouShareOrigin();
  const publicShare = sanitizePublicUrl(shareUrl || profileUrl, origin);
  const identityShare = sanitizePublicUrl(
    profileUrl.startsWith("http")
      ? profileUrl
      : profileUrl.startsWith("/")
        ? `${origin.replace(/\/$/, "")}${profileUrl}`
        : publicShare,
    origin
  );
  const publicNfc = sanitizePublicUrl(nfcUrl || shareUrl || profileUrl, origin);

  async function copy(label: string, value: string) {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopied(label);
    setTimeout(() => setCopied(null), 1800);
  }

  /** Always attach the cardholder's saved + published plate (never an unsaved draft face). */
  function livePlateShareInput(): ShareProfileInput | null {
    if (!identityShare) return null;
    // Studio with usePublishedPlate: never rasterize a draft. Elsewhere capture is engine fallback only.
    const captureLiveFace = !usePublishedPlate;
    return {
      title: celeCardShareTitle({ displayName: vcard.displayName, title: vcard.title }),
      text: celeCardShareMessage(
        { displayName: vcard.displayName, title: vcard.title, company: vcard.company },
        identityShare
      ),
      url: identityShare,
      imageUrl: vcard.slug
        ? absoluteCeleYouLivePlateShareUrls(
            vcard.slug,
            vcard.updatedAt || vcard.id || "live",
            origin
          )
        : null,
      capturePlate: Boolean(captureLiveFace),
      persistPlateCardId: persistLivePlate ? cardId || vcard.id || null : null,
    };
  }

  function saveContact() {
    void saveDigitalCardContact(vcard, { origin, source: "owner" }).then((result) => {
      if (result === "opened" || result === "downloaded" || result === "shared") {
        setShareNote(contactSaveHint(engine.capability.platform));
      }
      window.setTimeout(() => setShareNote(null), 8000);
    });
  }

  async function writeTag() {
    setNfcBusy(true);
    setNfcMessage(null);
    const result = await writeCeleCardNfcUrl(publicNfc);
    setNfcBusy(false);
    setNfcMessage(result.ok ? "Tag written. The tag opens this CeleYou." : result.reason);
  }

  async function shareProfile() {
    const input = livePlateShareInput();
    if (!input) {
      setShareNote("Publish your CeleYou before sharing.");
      window.setTimeout(() => setShareNote(null), 6000);
      return;
    }
    const result = await engine.share(input);
    if (result === "copied") {
      setShareNote("Live card and link copied.");
    } else if (result === "unavailable") {
      await copy("link", identityShare);
      setShareNote("Link copied.");
    } else if (result === "shared") {
      setShareNote(null);
    } else {
      setShareNote(null);
    }
    window.setTimeout(() => setShareNote(null), 6000);
  }

  async function copyProfileLink() {
    const input = livePlateShareInput();
    if (!input) {
      setShareNote("Publish your CeleYou before sharing.");
      window.setTimeout(() => setShareNote(null), 6000);
      return;
    }
    const result = await copyCeleYouProfile(input);
    if (result === "copied") {
      setCopied("link");
      setShareNote("Live card and profile link copied.");
      window.setTimeout(() => setCopied(null), 1800);
    } else {
      await copy("link", identityShare);
      setShareNote("Live profile link copied.");
    }
    window.setTimeout(() => setShareNote(null), 4000);
  }

  async function shareWhatsApp() {
    const input = livePlateShareInput();
    if (!input) return;
    // Prefer the OS share sheet with the live plate attached (WhatsApp picks it up on phones).
    const result = await engine.share(input);
    if (result === "shared" || result === "cancelled") return;
    window.open(
      celeYouWhatsAppShareHref(
        celeCardShareMessage(
          { displayName: vcard.displayName, title: vcard.title, company: vcard.company },
          identityShare
        ),
        identityShare
      ),
      "_blank",
      "noopener,noreferrer"
    );
  }

  const ready = Boolean(identityShare || publicShare);
  const immersivePresent = presentUrl.includes("immersive=1")
    ? presentUrl
    : `${presentUrl}${presentUrl.includes("?") ? "&" : "?"}immersive=1`;

  async function toggleDiscoverable() {
    if (!cardId || discoverBusy) return;
    const next = !discoverable;
    setDiscoverBusy(true);
    try {
      const res = await fetch(`/api/digital-business-cards/${cardId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proximityDiscoverable: next }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setNfcMessage(typeof json.error === "string" ? json.error : "Could not update Tap-to-Connect.");
        return;
      }
      setDiscoverable(next);
      onProximityChange?.(next);
    } catch {
      setNfcMessage("Could not update Tap-to-Connect.");
    } finally {
      setDiscoverBusy(false);
    }
  }

  return (
    <div id="share" className="space-y-3">
      <p className="text-sm font-semibold text-slate-900">{SHARE_MY_CELEYOU}</p>
      <p className="text-xs font-medium text-slate-800">{displayName}</p>

      <Button
        type="button"
        disabled={!ready}
        className="w-full bg-[#0B8A83] text-white hover:bg-[#0B8A83]/90"
        onClick={() => void shareProfile()}
      >
        <Share2 className="mr-2 h-4 w-4" />
        {SHARE_MY_CARD_CTA}
      </Button>

      <div className="cta-phrase-grid gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!ready || !identityShare}
          onClick={() => void copyProfileLink()}
        >
          <Copy className="mr-2 h-4 w-4" />
          {copied === "link" ? "Copied" : COPY_PROFILE_LINK_CTA}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!ready || !identityShare}
          onClick={() => void shareWhatsApp()}
        >
          WhatsApp
        </Button>
        {ready ? (
          <Button asChild variant="outline" size="sm">
            <a href={celeYouEmailShareHref(celeCardShareTitle({ displayName: vcard.displayName, title: vcard.title }), celeCardShareMessage({ displayName: vcard.displayName, title: vcard.title, company: vcard.company }, identityShare), identityShare)}>
              <Mail className="mr-2 h-4 w-4" />
              Email
            </a>
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm" disabled>
            Email
          </Button>
        )}
        <Button type="button" variant="outline" size="sm" disabled={!ready} onClick={saveContact}>
          <Contact className="mr-2 h-4 w-4" />
          {SAVE_CONTACT_CTA}
        </Button>
        {vcard.slug ? (
          <Button asChild variant="outline" size="sm">
            <Link href={digitalCardWalletPath(vcard.slug)}>
              <WalletCards className="mr-2 h-4 w-4" />
              {WALLET_PASS_CTA}
            </Link>
          </Button>
        ) : null}
        <Button asChild variant="outline" size="sm" disabled={!ready}>
          <Link href={immersivePresent}>
            <CreditCard className="mr-2 h-4 w-4" />
            Hold up this card
          </Link>
        </Button>
      </div>
      {shareNote ? <p className="text-xs leading-relaxed text-slate-700">{shareNote}</p> : null}

      {publicShare ? (
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={celeYouPrintQrPngSrc(publicShare)}>
              <QrCode className="mr-2 h-4 w-4" />
              Download QR PNG
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={celeYouPrintQrSvgSrc(publicShare)}>Download QR SVG</a>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!ready}
            onClick={() =>
              void copy(
                "signature",
                celeYouEmailSignaturePlain({
                  displayName: vcard.displayName,
                  title: vcard.title,
                  company: vcard.company,
                  profileUrl: identityShare,
                })
              )
            }
          >
            <Mail className="mr-2 h-4 w-4" />
            {copied === "signature" ? "Signature copied" : "Copy email signature"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!ready}
            onClick={() => {
              const handle = sanitizeReferralHandle(identityShare.split("/").filter(Boolean).pop() || "");
              void copy("invite", celeYouInviteUrl(origin, handle));
            }}
          >
            {copied === "invite" ? "Invite copied" : "Invite a colleague"}
          </Button>
        </div>
      ) : null}
      {copied === "invite" || copied === "signature" ? (
        <p className="text-xs text-slate-500">{CELEYOU_REFERRAL_COPY}</p>
      ) : null}

      <CeleYouNameDropSetup />

      <div className="rounded-xl border border-slate-200 p-3">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          <Nfc className="h-3.5 w-3.5" />
          NFC
        </p>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          A programmed NFC card opens this CeleYou. {nfc.guidance}
        </p>
        {nfc.canWrite ? (
          <button
            type="button"
            disabled={nfcBusy || !ready}
            onClick={() => void writeTag()}
            className="mt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0B8A83]"
          >
            Write tag
          </button>
        ) : (
          <button
            type="button"
            className="mt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0B8A83]"
            onClick={() => void copy("nfc", publicNfc)}
          >
            {copied === "nfc" ? "Copied NFC link" : "Copy NFC link"}
          </button>
        )}
        {nfcMessage ? <p className="mt-2 text-xs text-slate-700">{nfcMessage}</p> : null}
      </div>
      <div className="rounded-xl border border-slate-200 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">CelePalm</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          Premium add-on. When matching is live, a palm scan opens this same CeleYou — parallel to Smart QR and NFC.
        </p>
        <Link
          href="/dashboard/celeid/celepalm"
          className="mt-2 inline-block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F766E]"
        >
          Manage CelePalm
        </Link>
      </div>
      {cardId ? (
        <div className="flex items-start gap-2 rounded-xl border border-slate-200 p-3 text-sm text-slate-700">
          <input
            id="studio-tap-discoverable"
            type="checkbox"
            className="mt-0.5"
            checked={discoverable}
            disabled={discoverBusy}
            onChange={() => void toggleDiscoverable()}
          />
          <span className="min-w-0 flex-1">
            <label htmlFor="studio-tap-discoverable" className="whitespace-nowrap font-medium text-slate-900">
              Allow Tap-to-Connect
            </label>
            <span className="mt-0.5 block text-xs text-slate-500">
              Let nearby guests start Tap-to-Connect when you show your card.
            </span>
            <Link href={TAP_STUDIO_PATH} className="mt-1 inline-block whitespace-nowrap text-xs font-semibold text-[#0B8A83]">
              Open Tap studio
            </Link>
          </span>
        </div>
      ) : null}
    </div>
  );
}
