"use client";

import { useRef, useState } from "react";
import { Upload, ImagePlus, Loader2, X, Camera, Images } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ImageCropDialog } from "@/components/media/image-crop-dialog";
import type { CropAspectPreset } from "@/lib/image/crop-utils";
import { readImageDimensions } from "@/lib/image/crop-utils";
import { extractImagePalette } from "@/lib/extract-image-palette";
import {
  uploadFormDataWithProgress,
  validateClientImage,
} from "@/lib/media/upload-with-progress";
import { UploadedMedia } from "@/components/media/uploaded-media";

export interface UploadedImageResult {
  url: string;
  name: string;
}

interface ImageUploadCropperProps {
  label?: string;
  hint?: string;
  defaultAspect?: CropAspectPreset;
  allowedAspects?: CropAspectPreset[];
  uploadEndpoint?: string;
  extraFormFields?: Record<string, string>;
  onUploaded: (result: UploadedImageResult) => void;
  /** Custom upload handler (e.g. event QR logo), skips default endpoint */
  onCustomUpload?: (blob: Blob, fileName: string) => Promise<UploadedImageResult>;
  onError?: (message: string) => void;
  onPickerOpen?: (source: "gallery" | "camera") => void;
  disabled?: boolean;
  className?: string;
  previewUrl?: string | null;
  onClear?: () => void;
  buttonLabel?: string;
  /**
   * Max accepted source file size. Pass `Infinity` when the consumer compresses
   * in `onCustomUpload`, the source size no longer bounds what gets uploaded.
   */
  maxFileBytes?: number;
  /** Footer text under the drop zone. Defaults to the generic 10MB wording. */
  dropzoneNote?: string;
  /**
   * Social-style sources: gallery/photos + live camera.
   * Uses separate file inputs (`capture`) so mobile OSes open Photos vs Camera cleanly.
   */
  enableCamera?: boolean;
  /** Front camera for portraits, rear camera for documents. */
  cameraFacing?: "user" | "environment";
  /** Light labels for dark surrounding panels. The drop zone itself stays readable. */
  tone?: "light" | "dark";
  /** Status line shown after a successful upload. */
  readyLabel?: string;
}

export function ImageUploadCropper({
  label,
  hint = "Upload from your device, crop and frame before saving.",
  defaultAspect = "free",
  allowedAspects,
  uploadEndpoint = "/api/invitations/upload",
  extraFormFields,
  onUploaded,
  onCustomUpload,
  onError,
  onPickerOpen,
  disabled,
  className,
  previewUrl,
  onClear,
  buttonLabel = "Upload image",
  maxFileBytes,
  dropzoneNote = "or drag & drop · JPEG, PNG, WebP, AVIF · max 10MB",
  enableCamera = false,
  cameraFacing = "environment",
  tone = "light",
  readyLabel = "Logo ready",
}: ImageUploadCropperProps) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [pendingName, setPendingName] = useState("image.jpg");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  function report(message: string) {
    setLocalError(message);
    onError?.(message);
  }

  async function pickFile(file: File) {
    const err = validateClientImage(file, maxFileBytes);
    if (err) {
      report(err);
      return;
    }
    setLocalError(null);
    try {
      const { url } = await readImageDimensions(file);
      setPendingName(file.name || "photo.jpg");
      setCropSrc(url);
    } catch {
      report("Could not read image.");
    }
  }

  async function handleCropConfirm(blob: Blob, name: string) {
    setUploading(true);
    setProgress(0);
    try {
      const result = onCustomUpload
        ? await onCustomUpload(blob, name)
        : await uploadBlobInternal(blob, name, setProgress);
      onUploaded(result);
      setLocalError(null);
      if (cropSrc?.startsWith("blob:")) URL.revokeObjectURL(cropSrc);
      setCropSrc(null);
    } catch (e) {
      report(e instanceof Error ? e.message : "Upload failed. You can try again.");
      throw e;
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }

  async function uploadBlobInternal(
    blob: Blob,
    name: string,
    onProg?: (n: number) => void
  ): Promise<UploadedImageResult> {
    const preview = URL.createObjectURL(blob);
    let paletteFields: Record<string, string> = {};
    try {
      const palette = await extractImagePalette(preview);
      paletteFields = {
        colors: JSON.stringify(palette.colors),
        brightness: String(palette.brightness),
        aspectRatio: String(palette.aspectRatio),
      };
    } catch {
      // optional
    }
    URL.revokeObjectURL(preview);

    const fd = new FormData();
    fd.append("file", new File([blob], name, { type: blob.type || "image/jpeg" }));
    fd.append("role", extraFormFields?.role ?? "hero");
    Object.entries({ ...extraFormFields, ...paletteFields }).forEach(([k, v]) => fd.append(k, v));

    const { ok, json } = await uploadFormDataWithProgress(uploadEndpoint, fd, onProg);
    if (!ok) {
      throw new Error((json.error as string) || "Upload failed");
    }
    const data = json.data as { url: string; name?: string };
    return { url: data.url, name: data.name ?? name };
  }

  function onFileInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) void pickFile(f);
    e.target.value = "";
  }

  const actionButtons = (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-full max-w-full gap-2 touch-manipulation"
        disabled={disabled || uploading}
        onClick={() => {
          onPickerOpen?.("gallery");
          galleryRef.current?.click();
        }}
      >
        {uploading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : enableCamera ? (
          <Images className="h-4 w-4" />
        ) : (
          <Upload className="h-4 w-4" />
        )}
        {uploading
          ? `Uploading ${progress}%`
          : enableCamera
            ? "Choose from gallery"
            : buttonLabel}
      </Button>
      {enableCamera && (
        <Button
          type="button"
          className="min-h-11 w-full max-w-full gap-2 touch-manipulation bg-[#0B8A83] hover:bg-[#097a74]"
          disabled={disabled || uploading}
          onClick={() => {
            onPickerOpen?.("camera");
            cameraRef.current?.click();
          }}
        >
          <Camera className="h-4 w-4" />
          Take photo
        </Button>
      )}
    </div>
  );

  return (
    <div className={cn("space-y-3", className)}>
      {label && <p className={cn("text-sm font-medium", tone === "dark" ? "text-slate-100" : "text-slate-900")}>{label}</p>}
      {localError && !cropSrc ? (
        <p
          role="alert"
          className={cn(
            "rounded-lg border px-3 py-2 text-sm",
            tone === "dark" ? "border-rose-300/40 bg-rose-500/15 text-rose-50" : "border-rose-200 bg-rose-50 text-rose-800"
          )}
        >
          {localError} You can choose another image and try again.
        </p>
      ) : null}
      {localError && cropSrc ? (
        <p role="alert" className="fixed bottom-4 left-1/2 z-[260] w-[min(92vw,28rem)] -translate-x-1/2 rounded-xl bg-rose-800 px-4 py-3 text-sm text-white shadow-lg">
          {localError} The framed image is still open, so you can try the upload again.
        </p>
      ) : null}

      {previewUrl ? (
        <div className="space-y-2">
          <div className="flex items-center gap-3 rounded-xl border bg-white p-3">
            <UploadedMedia
              src={previewUrl}
              alt=""
              className="h-16 w-16 rounded-lg object-cover border"
              width={64}
              height={64}
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-800 truncate">{readyLabel}</p>
              <p className="text-xs text-slate-500">
                {enableCamera ? "Replace from gallery or camera" : "Cropped and uploaded"}
              </p>
            </div>
            {onClear && (
              <Button type="button" size="icon" variant="ghost" onClick={onClear} aria-label={`Remove ${readyLabel.replace(/ ready$/i, "").toLowerCase()}`}>
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
          {enableCamera ? (
            actionButtons
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full gap-2"
              disabled={disabled || uploading}
              onClick={() => {
                onPickerOpen?.("gallery");
                galleryRef.current?.click();
              }}
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Replace image
            </Button>
          )}
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void pickFile(file);
          }}
          className={cn(
            "rounded-xl border-2 border-dashed p-5 text-center transition-colors",
            dragOver ? "border-brand-500 bg-brand-50/50" : "border-slate-200 bg-slate-50/50",
            disabled && "opacity-50 pointer-events-none"
          )}
        >
          <ImagePlus className="h-8 w-8 mx-auto text-slate-400 mb-2" />
          <p className="text-sm text-slate-600 mb-3">{hint}</p>
          {actionButtons}
          <p className="text-[11px] text-slate-400 mt-2">
            {enableCamera
              ? "Gallery or live camera · then crop · JPEG, HEIC, PNG, WebP, GIF, AVIF"
              : dropzoneNote}
          </p>
          {uploading && (
            <div className="mt-3 h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div className="h-full bg-brand-600 transition-all" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>
      )}

      {/* Photos / files. No capture attribute so OS opens the media library */}
      <input
        ref={galleryRef}
        type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,image/avif,image/bmp,.jfif,.heic,.heif,image/*"
        className="hidden"
        onChange={onFileInputChange}
      />

      {/* Live camera. Capture hints mobile browsers to open the camera app */}
      {enableCamera && (
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture={cameraFacing}
          className="hidden"
          onChange={onFileInputChange}
        />
      )}

      {cropSrc && (
        <ImageCropDialog
          open
          imageSrc={cropSrc}
          fileName={pendingName}
          defaultAspect={defaultAspect}
          allowedAspects={allowedAspects}
          onClose={() => {
            if (cropSrc.startsWith("blob:")) URL.revokeObjectURL(cropSrc);
            setCropSrc(null);
          }}
          onConfirm={handleCropConfirm}
        />
      )}
    </div>
  );
}
