"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  HUMAN_AVATARS,
  STYLE_AVATARS,
  findPresetAvatar,
  isUploadedAvatarUrl,
  type PresetAvatar,
} from "@/lib/avatars/preset-avatars";
import { ImageUploadCropper } from "@/components/media/image-upload-cropper";
import { CROP_PRESETS } from "@/lib/image/crop-utils";

interface AvatarPickerProps {
  value: string;
  onChange: (url: string) => void;
  className?: string;
  onError?: (message: string) => void;
}

function AvatarGrid({
  items,
  value,
  onChange,
  label,
}: {
  items: PresetAvatar[];
  value: string;
  onChange: (url: string) => void;
  label: string;
}) {
  return (
    <div
      className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 max-h-64 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/60 p-2.5"
      role="listbox"
      aria-label={label}
    >
      {items.map((avatar) => {
        const selected = value === avatar.url;
        return (
          <button
            key={avatar.id}
            type="button"
            role="option"
            aria-selected={selected}
            title={avatar.label}
            onClick={() => onChange(avatar.url)}
            className={cn(
              "relative aspect-square rounded-full overflow-hidden border-2 transition-all touch-manipulation",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40",
              selected
                ? "border-brand-500 ring-2 ring-brand-500/30 scale-[1.04] shadow-md"
                : "border-white hover:border-brand-300 hover:scale-[1.03] shadow-sm"
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={avatar.url}
              alt={avatar.label}
              className="h-full w-full object-cover"
              draggable={false}
            />
            {selected && (
              <span className="absolute inset-0 flex items-center justify-center bg-brand-900/25">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-brand-700 shadow">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function AvatarPicker({ value, onChange, className, onError }: AvatarPickerProps) {
  const preset = findPresetAvatar(value);
  const uploaded = isUploadedAvatarUrl(value);
  const title = uploaded
    ? "Your photo"
    : preset?.label ?? (value ? "Custom avatar" : "Choose a face or upload a photo");

  return (
    <div className={cn("space-y-5", className)}>
      <div className="flex items-center gap-3">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt="Selected avatar"
            className="h-16 w-16 rounded-full object-cover border border-slate-200 shadow-sm"
          />
        ) : (
          <div className="h-16 w-16 rounded-full border-2 border-dashed border-slate-200 bg-slate-50" />
        )}
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-800">{title}</p>
          <p className="text-xs text-slate-500">
            Used on your account across messages, marketplace, CeleYou, and the dashboard.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Upload your photo
        </p>
        <ImageUploadCropper
          hint="Choose from your photos or open the camera, then crop to a clean square. This becomes your account profile picture everywhere."
          buttonLabel="Upload profile photo"
          enableCamera
          cameraFacing="user"
          defaultAspect="1:1"
          allowedAspects={CROP_PRESETS.logo}
          previewUrl={uploaded ? value : null}
          readyLabel="Profile photo ready"
          onUploaded={(result) => onChange(result.url)}
          onClear={() => onChange("")}
          onError={onError}
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            People
          </p>
          <p className="text-[11px] text-slate-400">{HUMAN_AVATARS.length} illustrated faces</p>
        </div>
        <AvatarGrid
          items={HUMAN_AVATARS}
          value={value}
          onChange={onChange}
          label="Human avatar gallery"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Abstract styles
          </p>
          <p className="text-[11px] text-slate-400">{STYLE_AVATARS.length} color marks</p>
        </div>
        <AvatarGrid
          items={STYLE_AVATARS}
          value={value}
          onChange={onChange}
          label="Abstract avatar gallery"
        />
      </div>
    </div>
  );
}
