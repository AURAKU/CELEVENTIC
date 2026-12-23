"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useLocale } from "@/components/i18n/locale-provider";
import { MvpShell } from "@/components/invitation-mvp/mvp-shell";
import { PageLoader } from "@/components/ui/page-loader";
import { Button } from "@/components/ui/button";
import {
  InvitationStudioHub,
  type InvitationStudioHubHandle,
} from "@/components/invitation-studio/invitation-studio-hub";
import { getCatalogTemplate } from "@/lib/invitation-mvp/catalogue";
import { getDefaultDesignConfig } from "@/lib/invitation-templates";
import type { MusicSelection } from "@/lib/music/music-types";
import { resolveInvitationMusic } from "@/lib/music/resolve-invitation-music";
import type { InvitationDesignConfig } from "@/types/invitation-design";
import { useStudioHistory } from "@/hooks/use-studio-history";
import { useStudioAutosave } from "@/hooks/use-studio-autosave";
import { hasFullPackageAccess } from "@/lib/access/package-access";
import { isStudioUnlocked, isLiveInvitation } from "@/lib/invitation/studio-access";
import { displayHostNameFromOrder } from "@/lib/invitation/catalog-event-type";
import { studioOrderPreviewEvent } from "@/lib/invitation/studio-preview-event";
import {
  customisationThreadId,
  isCustomisationInvitationPackage,
} from "@/lib/invitation-mvp/packages";

export default function StudioPage() {
  const { t } = useLocale();
  const router = useRouter();
  const params = useParams();
  const { data: session } = useSession();
  const orderId = params.orderId as string;
  const hubRef = useRef<InvitationStudioHubHandle>(null);
  const [order, setOrder] = useState<Record<string, unknown> | null>(null);
  const [gateMessage, setGateMessage] = useState<string | null>(null);
  const [bootstrapped, setBootstrapped] = useState(false);
  const [saving, setSaving] = useState(false);

  const history = useStudioHistory(null, orderId);
  const snapshot = history.present;

  useEffect(() => {
    let cancelled = false;

    async function bootstrapOrder(data: Record<string, unknown>) {
      if (cancelled) return;
      setOrder(data);
      setGateMessage(null);
      const template = getCatalogTemplate(data.templateSlug as string);
      const base =
        (data.designConfig as InvitationDesignConfig) ??
        getDefaultDesignConfig((data.templateSlug as string) ?? template?.slug);
      const gallery = (data.galleryUrls as string[]) ?? [];
      const resolved = resolveInvitationMusic({
        orderSelection: data.musicSelection,
        legacyMusicUrl: data.musicPreference as string | null,
        design: base,
        catalogSlug: (data.templateSlug as string) ?? template?.slug ?? null,
      });
      history.reset({
        design: base,
        musicSelection: resolved.musicSelection,
        galleryUrls: gallery,
      });
      setBootstrapped(true);
    }

    async function load() {
      const res = await fetch(`/api/invitation-orders/${orderId}`);
      const d = await res.json();
      if (!d.success || cancelled) return;
      const status = d.data.status as string;

      if (!isStudioUnlocked(status)) {
        if (hasFullPackageAccess(session?.user?.role)) {
          const unlock = await fetch(`/api/invitation-orders/${orderId}/checkout`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ acceptTerms: true, portfolioConsent: false }),
          });
          const unlockData = await unlock.json();
          if (unlockData.success && unlockData.data?.unlockStudio) {
            const refreshed = await fetch(`/api/invitation-orders/${orderId}`).then((r) => r.json());
            if (refreshed.success) {
              await bootstrapOrder(refreshed.data);
              return;
            }
          }
        }
        setGateMessage(t("istudio.gate"));
        setOrder(d.data);
        return;
      }

      await bootstrapOrder(d.data);
    }

    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bootstrap once per order/session role
  }, [orderId, session?.user?.role, t]);

  const persist = useCallback(
    async (value: NonNullable<typeof snapshot>) => {
      const res = await fetch(`/api/invitation-orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          designConfig: value.design,
          musicSelection: value.musicSelection,
          galleryUrls: value.galleryUrls,
        }),
      });
      if (!res.ok) throw new Error(t("istudio.save_fail"));
    },
    [orderId, t]
  );

  const autosave = useStudioAutosave({
    value: snapshot,
    enabled: bootstrapped && Boolean(snapshot),
    debounceMs: 1800,
    save: async (value) => {
      if (!value) return;
      await persist(value);
    },
  });

  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (autosave.status === "dirty" || autosave.status === "saving") {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [autosave.status]);

  const hostName = useMemo(() => {
    if (!order) return t("istudio.preview_host");
    return displayHostNameFromOrder({
      eventType: order.eventType as string | undefined,
      hostName: order.hostName as string | undefined,
      coupleName1: order.coupleName1 as string | undefined,
      coupleName2: order.coupleName2 as string | undefined,
      deceasedName: order.deceasedName as string | undefined,
    });
  }, [order, t]);

  const previewEvent = useMemo(() => {
    if (!order) {
      return studioOrderPreviewEvent({
        hostName: t("istudio.preview_host"),
        eventTitle: t("istudio.preview_event"),
        eventDate: null,
        eventTime: null,
        story: null,
        venueName: null,
        landmark: null,
        mapsLink: null,
        contactPhone: null,
        dressCode: null,
        deceasedName: null,
      });
    }
    return studioOrderPreviewEvent({
      eventTitle: (order.eventTitle as string | null) ?? null,
      hostName,
      story: (order.story as string | null) ?? null,
      eventDate: (order.eventDate as string | Date | null) ?? null,
      eventTime: (order.eventTime as string | null) ?? null,
      venueName: (order.venueName as string | null) ?? null,
      landmark: (order.landmark as string | null) ?? null,
      mapsLink: (order.mapsLink as string | null) ?? null,
      contactPhone: (order.contactPhone as string | null) ?? null,
      dressCode: (order.dressCode as string | null) ?? null,
      deceasedName: (order.deceasedName as string | null) ?? null,
    });
  }, [order, hostName, t]);

  async function saveAndGoPreview() {
    if (!snapshot) return;
    setSaving(true);
    try {
      await persist(snapshot);
      autosave.markBaseline(snapshot);
      router.push(`/invitations/create/${orderId}/preview`);
    } finally {
      setSaving(false);
    }
  }

  function handleDesignChange(design: InvitationDesignConfig) {
    if (!snapshot) return;
    history.commit({ ...snapshot, design });
  }

  function handleMusicChange(selection: MusicSelection | null) {
    if (!snapshot) return;
    let nextDesign = snapshot.design;
    if (selection?.libraryTrackId) {
      nextDesign = {
        ...snapshot.design,
        experience: {
          ...snapshot.design.experience,
          defaultAudioTrackId: selection.libraryTrackId,
          experienceCustomized: true,
        },
      };
    }
    history.commit({
      ...snapshot,
      design: nextDesign,
      musicSelection: selection,
    });
  }

  function handleGalleryChange(urls: string[]) {
    if (!snapshot) return;
    history.commit({ ...snapshot, galleryUrls: urls });
  }

  if (gateMessage) {
    return (
      <MvpShell step={5} title={t("istudio.locked_title")} subtitle={t("istudio.locked_lede")}>
        <div className="mx-auto max-w-md rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center">
          <p className="text-slate-700">{gateMessage}</p>
          <Button
            className="mt-6 bg-[#0B8A83]"
            onClick={() => router.push(`/invitations/create/${orderId}/checkout`)}
          >
            {t("istudio.checkout")}
          </Button>
        </div>
      </MvpShell>
    );
  }

  if (!order || !snapshot || !bootstrapped) {
    return <PageLoader label={t("istudio.loading")} className="min-h-screen" />;
  }

  const catalogSlug = (order.templateSlug as string) ?? null;
  const isLive = isLiveInvitation({
    status: order.status as string | null,
    shareUrl: order.shareUrl as string | null,
  });
  const customisationChat = isCustomisationInvitationPackage(String(order.packageSlug ?? ""));

  return (
    <MvpShell
      step={5}
      variant="workspace"
      title={t("istudio.title")}
      subtitle={isLive ? t("istudio.lede_live") : t("istudio.lede_draft")}
    >
      {customisationChat ? (
        <div className="mb-4 rounded-2xl border border-[#D4A63A]/40 bg-[#0F172A] px-5 py-4 text-white flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1">
            <p className="text-sm font-semibold">{t("istudio.custom_unlocked")}</p>
            <p className="text-sm text-white/70 mt-0.5">{t("istudio.custom_lede")}</p>
          </div>
          <Button asChild className="shrink-0 bg-[#D4A63A] text-[#0F172A] hover:bg-[#F7EFD8]">
            <a href={`/dashboard/messages?thread=${encodeURIComponent(customisationThreadId(orderId))}`}>
              {t("istudio.open_chat")}
            </a>
          </Button>
        </div>
      ) : null}
      <InvitationStudioHub
        ref={hubRef}
        design={snapshot.design}
        event={previewEvent}
        message={(order.story as string) ?? ""}
        eventType={(order.eventType as string) ?? undefined}
        musicSelection={snapshot.musicSelection}
        onMusicChange={handleMusicChange}
        galleryUrls={snapshot.galleryUrls}
        onGalleryChange={handleGalleryChange}
        onChange={handleDesignChange}
        onSave={saveAndGoPreview}
        saving={saving}
        orderId={orderId}
        catalogSlug={catalogSlug}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onUndo={history.undo}
        onRedo={history.redo}
        saveStatus={autosave.status}
        lastSavedAt={autosave.lastSavedAt}
        onSaveNow={() => void autosave.saveNow()}
        onRequestPreview={() => void saveAndGoPreview()}
        versions={history.versions}
        onSaveVersion={history.saveNamedVersion}
        onRestoreVersion={history.restoreVersion}
        publishContext={{
          design: snapshot.design,
          eventTitle: previewEvent.title,
          eventDate: previewEvent.startDateRaw ?? previewEvent.startDate,
          hostName: (order.hostName as string) ?? previewEvent.hostName,
          eventType: (order.eventType as string) ?? undefined,
          deceasedName: (order.deceasedName as string) ?? undefined,
          galleryUrls: snapshot.galleryUrls,
          musicSelection: snapshot.musicSelection,
          mapsLink: previewEvent.mapsLink,
          venueName: previewEvent.venueName,
        }}
      />
      <div className="mx-auto mt-3 flex max-w-md gap-3 px-1">
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => router.push(`/invitations/create/${orderId}/checkout`)}
        >
          {t("istudio.back")}
        </Button>
        <Button
          className="flex-1 bg-[#0B8A83]"
          onClick={() => hubRef.current?.openPublishChecklist()}
          disabled={saving}
        >
          {t("istudio.preview_publish")}
        </Button>
      </div>
    </MvpShell>
  );
}
