"use client";

import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  QR_DEFAULT_LOGO_SIZE,
  QR_LOGO_SIZE_PRESETS,
  type QrDashboardLogoSize,
} from "@/lib/qr/qr-constants";

const PRESETS = Object.keys(QR_LOGO_SIZE_PRESETS) as QrDashboardLogoSize[];

interface QrLogoSizeControlProps {
  value: QrDashboardLogoSize;
  onChange: (value: QrDashboardLogoSize) => void;
  disabled?: boolean;
  className?: string;
}

/** Subtle / Balanced / Bold presets for branded QR center logo inset */
export function QrLogoSizeControl({
  value = QR_DEFAULT_LOGO_SIZE,
  onChange,
  disabled,
  className,
}: QrLogoSizeControlProps) {
  const { t } = useLocale();
  const sizeLabel = (preset: QrDashboardLogoSize) =>
    preset === "subtle"
      ? t("dashboard.evt_qr_subtle")
      : preset === "bold"
        ? t("dashboard.evt_qr_bold")
        : t("dashboard.evt_qr_balanced");
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-700">{t("dashboard.evt_qr_size")}</p>
        <p className="text-[11px] text-slate-400">
          {t("dashboard.evt_qr_scannable", { n: Math.round(QR_LOGO_SIZE_PRESETS[value] * 100) })}
        </p>
      </div>
      <div
        className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1"
        role="radiogroup"
        aria-label={t("dashboard.evt_qr_size_aria")}
      >
        {PRESETS.map((preset) => {
          const active = value === preset;
          return (
            <button
              key={preset}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(preset)}
              className={cn(
                "rounded-lg px-2 py-2 text-xs font-semibold transition-colors touch-manipulation min-h-[40px]",
                active
                  ? "bg-white text-brand-700 shadow-sm ring-1 ring-brand-200"
                  : "text-slate-600 hover:bg-white/70 hover:text-slate-900",
                disabled && "opacity-50 pointer-events-none"
              )}
            >
              {sizeLabel(preset)}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-slate-400 leading-relaxed">
        {t("dashboard.evt_qr_size_hint")}
      </p>
    </div>
  );
}
