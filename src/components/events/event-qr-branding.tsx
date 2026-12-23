"use client";

import { useState } from "react";
import { QrCode } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ImageUploadCropper } from "@/components/media/image-upload-cropper";
import { UploadedMedia } from "@/components/media/uploaded-media";
import { CROP_PRESETS } from "@/lib/image/crop-utils";
import {
  smartCompressImage,
  extensionForBlob,
  formatBytes,
  QR_LOGO_COMPRESSION,
} from "@/lib/image/smart-compress";
import { QrLogoSizeControl } from "@/components/qr/qr-logo-size-control";
import {
  QR_DEFAULT_LOGO_SIZE,
  parseQrLogoSize,
  type QrDashboardLogoSize,
} from "@/lib/qr/qr-constants";
import { useLocale } from "@/components/i18n/locale-provider";

interface EventQrBrandingProps {
  eventId: string;
  initialUrl?: string | null;
  initialLogoSize?: string | null;
}

export function EventQrBranding({
  eventId,
  initialUrl,
  initialLogoSize,
}: EventQrBrandingProps) {
  const { t } = useLocale();
  const [url, setUrl] = useState(initialUrl ?? null);
  const [logoSize, setLogoSize] = useState<QrDashboardLogoSize>(
    parseQrLogoSize(initialLogoSize ?? QR_DEFAULT_LOGO_SIZE)
  );
  const [loading, setLoading] = useState(false);
  const [savingSize, setSavingSize] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function uploadCropped(blob: Blob, name: string) {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      // Compress before upload so any source size is accepted. The QR renders the
      // logo at ~405px max (bold @ 2048), so the 1024px cap is invisible in output.
      const result = await smartCompressImage(blob, QR_LOGO_COMPRESSION);
      const finalName = name.replace(/\.[^.]+$/, "") + "." + extensionForBlob(result.blob);

      const fd = new FormData();
      fd.append("file", new File([result.blob], finalName, { type: result.blob.type }));
      const res = await fetch(`/api/events/${eventId}/qr-center-image`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        const message = (data?.error as string) ?? t("dashboard.evt_qr_upload_fail");
        setError(message);
        throw new Error(message);
      }

      setUrl(data.data.url);
      if (!result.untouched) {
        setNotice(
          t("dashboard.evt_qr_optimised", {
            from: formatBytes(result.originalBytes),
            to: formatBytes(result.blob.size),
            w: result.width,
            h: result.height,
            alpha: result.hasAlpha ? t("dashboard.evt_qr_alpha") : "",
          })
        );
      }
      return { url: data.data.url, name: finalName };
    } finally {
      setLoading(false);
    }
  }

  async function remove() {
    setLoading(true);
    const res = await fetch(`/api/events/${eventId}/qr-center-image`, { method: "DELETE" });
    if (res.ok) {
      setUrl(null);
      setNotice("");
      setError("");
    }
    setLoading(false);
  }

  async function saveLogoSize(next: QrDashboardLogoSize) {
    setLogoSize(next);
    setSavingSize(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/events/${eventId}/qr-center-image`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logoSize: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("dashboard.evt_qr_size_fail"));
      setLogoSize(parseQrLogoSize(data.data.logoSize));
      setNotice(
        t("dashboard.evt_qr_size_set", {
          size:
            next === "subtle"
              ? t("dashboard.evt_qr_subtle")
              : next === "bold"
                ? t("dashboard.evt_qr_bold")
                : t("dashboard.evt_qr_balanced"),
        })
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : t("dashboard.evt_qr_size_fail"));
    } finally {
      setSavingSize(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <QrCode className="h-4 w-4 text-brand-600" />
          {t("dashboard.evt_qr_logo")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-slate-600">
          {t("dashboard.evt_qr_lede")}
        </p>

        {url && (
          <div className="relative flex h-20 w-20 items-center justify-center rounded-xl border bg-white p-1.5 overflow-hidden">
            {/* object-contain, full uploaded mark, never cropped in the preview tile */}
            <UploadedMedia
              src={url}
              alt={t("dashboard.evt_qr_alt")}
              width={72}
              height={72}
              className="max-h-full max-w-full object-contain"
            />
          </div>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}
        {notice && <p className="text-sm text-emerald-700">{notice}</p>}

        <ImageUploadCropper
          defaultAspect="free"
          allowedAspects={CROP_PRESETS.all}
          previewUrl={url}
          onClear={() => void remove()}
          disabled={loading}
          buttonLabel={url ? t("dashboard.evt_qr_replace") : t("dashboard.evt_qr_upload")}
          hint={t("dashboard.evt_qr_hint")}
          maxFileBytes={Infinity}
          dropzoneNote={t("dashboard.evt_qr_drop")}
          onCustomUpload={uploadCropped}
          onUploaded={(r) => setUrl(r.url)}
          onError={setError}
        />

        <QrLogoSizeControl
          value={logoSize}
          onChange={(v) => void saveLogoSize(v)}
          disabled={loading || savingSize}
        />

        <p className="text-xs text-slate-400">
          {t("dashboard.evt_qr_formats")}
        </p>
      </CardContent>
    </Card>
  );
}
