"use client";

import { InvitationStudioPreview } from "@/components/invitation/invitation-studio-preview";
import { cn } from "@/lib/utils";
import type { StudioDevice } from "@/components/invitation-studio/studio-toolbar";
import type { InvitationDesignConfig } from "@/types/invitation-design";
import type { MusicSelection } from "@/lib/music/music-types";
import { SNAP_GUIDES, type SnapGuideId } from "@/lib/invitation-studio/studio-layers";
import { useLocale } from "@/components/i18n/locale-provider";

interface StudioCanvasProps {
  device: StudioDevice;
  design: InvitationDesignConfig;
  event: {
    title: string;
    hostName: string;
    description?: string | null;
    startDate: string;
    startDateRaw?: string;
    venueName?: string | null;
    landmark?: string | null;
    mapsLink?: string | null;
    contactPhone?: string | null;
    dressCode?: string | null;
  };
  message?: string;
  musicSelection?: MusicSelection | null;
  galleryUrls?: string[];
  catalogSlug?: string | null;
}

/**
 * Honest device widths, the canvas renders the real guest renderer natively at
 * each width (never a scaled-down mockup), so CSS max-widths/breakpoints inside
 * the invite reflow exactly as they would on that class of device. Each `maxW`
 * is capped by the parent's `w-full`, so it also never overflows the available
 * studio panel on smaller studio windows.
 */
const DEVICE_FRAME: Record<
  StudioDevice,
  { maxW: string; labelKey: string; radius: string; bezel: string; screenRadius: string }
> = {
  mobile: {
    maxW: "max-w-[390px]",
    labelKey: "istudio.frame_phone",
    radius: "rounded-[2.75rem]",
    screenRadius: "rounded-[2.1rem]",
    bezel: "p-[10px] bg-slate-900 shadow-2xl ring-1 ring-black/50",
  },
  tablet: {
    // iPad-portrait width, genuinely reflows the invite's own responsive CSS,
    // not a stretched phone mockup.
    maxW: "max-w-[768px]",
    labelKey: "istudio.frame_tablet",
    radius: "rounded-[1.75rem]",
    screenRadius: "rounded-[1.35rem]",
    bezel: "p-3 bg-slate-800 shadow-2xl ring-1 ring-black/40",
  },
  desktop: {
    // Real desktop viewport width (not the old 768px alias) so the "Desktop"
    // tab is visibly distinct from Tablet.
    maxW: "max-w-[1180px]",
    labelKey: "istudio.frame_desktop",
    radius: "rounded-xl",
    screenRadius: "rounded-b-lg",
    bezel: "bg-slate-800 shadow-2xl ring-1 ring-black/40",
  },
};

export const STUDIO_DEVICE_STORAGE_KEY = "celeventic-studio-device";

function BrowserChrome() {
  return (
    <div className="flex items-center gap-2 rounded-t-xl bg-slate-700/90 px-3 py-2" aria-hidden>
      <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
      <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
      <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
      <div className="ml-2 flex-1 truncate rounded-full bg-slate-900/60 px-3 py-1 text-center text-[10px] text-white/50">
        your-event.celeventic.com
      </div>
    </div>
  );
}

function DeviceNotch({ device }: { device: StudioDevice }) {
  if (device === "mobile") {
    return (
      <div
        className="absolute left-1/2 top-1.5 z-20 h-5 w-28 -translate-x-1/2 rounded-full bg-black"
        aria-hidden
      />
    );
  }
  if (device === "tablet") {
    return (
      <div
        className="absolute left-1/2 top-2 z-20 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-slate-950/70"
        aria-hidden
      />
    );
  }
  return null;
}

function SnapGuideOverlay({ guideId }: { guideId?: string | null }) {
  if (!guideId || guideId === "none") return null;
  const guide = SNAP_GUIDES.find((g) => g.id === (guideId as SnapGuideId));
  if (!guide) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-30" aria-hidden>
      <div
        className="absolute left-0 right-0 border-t border-dashed border-[#D4A63A]/70"
        style={{ top: `${guide.y}%` }}
      />
      <div
        className="absolute top-0 bottom-0 border-l border-dashed border-[#D4A63A]/70"
        style={{ left: `${guide.x}%` }}
      />
      <div
        className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#D4A63A] shadow"
        style={{ left: `${guide.x}%`, top: `${guide.y}%` }}
      />
    </div>
  );
}

export function StudioCanvas({
  device,
  design,
  event,
  message,
  musicSelection,
  galleryUrls,
  catalogSlug,
}: StudioCanvasProps) {
  const { t } = useLocale();
  const frame = DEVICE_FRAME[device];
  const snapGuideId = design.experience?.snapGuideId;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Soft studio atmosphere, not a flat fill */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(11,138,131,0.08),transparent_50%),radial-gradient(ellipse_at_80%_80%,rgba(212,166,58,0.1),transparent_45%),linear-gradient(160deg,#0f172a_0%,#1e293b_40%,#0f172a_100%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23fff' fill-opacity='1'%3E%3Cpath d='M0 0h1v40H0V0zm39 0h1v40h-1V0z'/%3E%3Cpath d='M0 0h40v1H0V0zm0 39h40v1H0v-1z'/%3E%3C/g%3E%3C/svg%3E\")",
        }}
      />

      <div className="relative z-[1] flex shrink-0 items-center justify-center gap-2 px-4 pt-3">
        <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-medium tracking-wide text-white/80 backdrop-blur-sm">
          {t("istudio.live_canvas", { frame: t(frame.labelKey) })}
        </span>
      </div>

      <div className="relative z-[1] flex min-h-0 flex-1 items-start justify-center overflow-y-auto px-4 py-6">
        <div
          className={cn(
            "relative w-full transition-[max-width] duration-300 ease-out",
            frame.maxW,
            frame.bezel,
            frame.radius
          )}
        >
          {device === "desktop" && <BrowserChrome />}
          <div className={cn("relative overflow-hidden bg-black", frame.screenRadius)}>
            <DeviceNotch device={device} />
            <InvitationStudioPreview
              design={design}
              event={event}
              message={message ?? ""}
              invitationName={event.title}
              musicSelection={musicSelection}
              galleryUrls={galleryUrls}
              catalogSlug={catalogSlug}
            />
            <SnapGuideOverlay guideId={snapGuideId} />
            {device === "mobile" && (
              <div
                className="pointer-events-none absolute bottom-1.5 left-1/2 z-30 h-1 w-28 -translate-x-1/2 rounded-full bg-white/40"
                aria-hidden
              />
            )}
            <div
              className={cn(
                "pointer-events-none absolute left-2 right-2 z-30 flex justify-center",
                device === "mobile" ? "bottom-6" : "bottom-2"
              )}
            >
              <span className="rounded-full bg-black/60 px-2.5 py-1 text-[9px] font-medium tracking-wide text-white/90 backdrop-blur-sm">
                Preview-safe · RSVP & payments disabled
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
