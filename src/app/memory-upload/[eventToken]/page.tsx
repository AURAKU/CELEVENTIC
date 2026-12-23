"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useParams } from "next/navigation";
import { PageLoader } from "@/components/ui/page-loader";
import { GuestMemoryUpload } from "@/components/memory/guest-memory-upload";
import { customerShareOrigin, pinOwnedCustomerUrl } from "@/lib/app-url";
import { readOrCreateClientGuestKey } from "@/lib/memory/memory-guest-identity";
import type { MemoryThemeCssVars } from "@/lib/memory/memory-theme";

export default function MemoryUploadPage() {
  const params = useParams();
  const token = params.eventToken as string;
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    event: { title: string; hostName: string; slug: string; subtitle?: string | null };
    invitationLink: string | null;
    thankYouHref?: string | null;
    viewToken?: string;
    hasConsent?: boolean;
    theme?: { cssVars?: CSSProperties };
    settings: {
      maxPhotosPerGuest: number;
      maxVideosPerGuest: number;
      maxImageSizeMb: number;
      maxVideoSizeMb: number;
      allowAnonymousUploads: boolean;
      approvalRequired?: boolean;
      isEnabled: boolean;
      windowOpen: boolean;
    };
  } | null>(null);

  useEffect(() => {
    const guestKey = readOrCreateClientGuestKey();
    fetch(`/api/public/memory-upload/${token}?guestKey=${encodeURIComponent(guestKey)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setData(d.data);
        setLoading(false);
      });
  }, [token]);

  if (loading) return <PageLoader />;
  if (!data) return <p className="text-center py-20 text-slate-500">Upload link invalid or expired.</p>;

  const baseUrl = customerShareOrigin(typeof window !== "undefined" ? window.location.origin : "");
  const memoriesUrl = data.viewToken
    ? `${baseUrl}/memory/${data.viewToken}`
    : `${baseUrl}/events/${data.event.slug}/memories`;
  const invitationUrl = data.invitationLink
    ? `${baseUrl}/invite/${data.invitationLink}`
    : `${baseUrl}/events/${data.event.slug}`;
  const thankYouUrl = data.thankYouHref
    ? data.thankYouHref.startsWith("http")
      ? pinOwnedCustomerUrl(data.thankYouHref) ?? data.thankYouHref
      : `${baseUrl}${data.thankYouHref}`
    : null;

  return (
    <div
      className="public-viewport-shell py-8 px-4 sm:px-6 pb-[max(2rem,env(safe-area-inset-bottom))]"
      style={{
        ...data.theme?.cssVars,
        background:
          "linear-gradient(180deg, var(--memory-color-surface, #FBF6EF) 0%, color-mix(in srgb, var(--memory-color-surface, #FBF6EF) 86%, var(--memory-color-accent, #C7A35A)) 100%)",
        color: "var(--memory-color-ink, #1B365D)",
        fontFamily: "var(--memory-font-body, var(--font-cormorant), Georgia, serif)",
      }}
    >
      <GuestMemoryUpload
        token={token}
        eventTitle={data.event.title}
        hostName={data.event.hostName}
        subtitle={data.event.subtitle}
        maxPhotosPerGuest={data.settings.maxPhotosPerGuest}
        maxVideosPerGuest={data.settings.maxVideosPerGuest}
        maxImageSizeMb={data.settings.maxImageSizeMb}
        maxVideoSizeMb={data.settings.maxVideoSizeMb}
        allowAnonymousUploads={data.settings.allowAnonymousUploads}
        windowOpen={data.settings.windowOpen && data.settings.isEnabled}
        memoriesUrl={memoriesUrl}
        invitationUrl={invitationUrl}
        thankYouUrl={thankYouUrl ?? undefined}
        themeVars={data.theme?.cssVars as MemoryThemeCssVars | undefined}
        initialHasConsent={Boolean(data.hasConsent)}
        approvalRequired={Boolean(data.settings.approvalRequired)}
      />
    </div>
  );
}
