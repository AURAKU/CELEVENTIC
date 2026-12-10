"use client";

import { useEffect, useId, type ButtonHTMLAttributes, type ReactNode } from "react";
import { WarningIcon, InboxIcon, RefreshIcon, CloseIcon } from "@/components/icons/shell-icon";
import { cn } from "@/lib/utils";
import {
  ECOSYSTEM_DESIGN_TOKENS,
  type EcosystemSemanticTone,
} from "@/components/ecosystem/ecosystem-tokens";

export interface EcosystemTouchButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
  fullWidth?: boolean;
}

/**
 * Accessible mobile-first button primitive targeting 44–48px touch areas,
 * WCAG 2.2 AA contrast, keyboard focus rings, and reduced-motion support.
 */
export function EcosystemTouchButton({
  variant = "primary",
  loading = false,
  fullWidth = false,
  className,
  disabled,
  children,
  type = "button",
  ...rest
}: EcosystemTouchButtonProps) {
  const variantClasses = {
    primary:
      "bg-[#0B8A83] text-white hover:bg-[#097068] border border-transparent shadow-xs dark:bg-[#0FA8A0] dark:text-slate-950 dark:hover:bg-[#0B8A83]",
    secondary:
      "bg-white text-slate-900 border border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-800",
    ghost:
      "bg-transparent text-slate-700 border border-transparent hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800",
    danger:
      "bg-rose-600 text-white border border-transparent hover:bg-rose-700 dark:bg-rose-500 dark:text-white",
  }[variant];

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium",
        "transition-colors duration-150 motion-reduce:transition-none",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950",
        "disabled:cursor-not-allowed disabled:opacity-55",
        fullWidth && "w-full",
        variantClasses,
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function EcosystemStatusBadge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: EcosystemSemanticTone;
  children: ReactNode;
  className?: string;
}) {
  const t = ECOSYSTEM_DESIGN_TOKENS.semantic[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        t.lightBg,
        t.lightText,
        t.lightBorder,
        t.darkBg,
        t.darkText,
        t.darkBorder,
        className
      )}
    >
      {children}
    </span>
  );
}

export function EcosystemBottomSheet({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "w-full max-w-lg rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl",
          "dark:border-slate-800 dark:bg-slate-900",
          "pb-[max(1.25rem,env(safe-area-inset-bottom))]",
          "max-h-[88dvh] overflow-y-auto transition-transform duration-200 motion-reduce:transition-none"
        )}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700 sm:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <CloseIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

export function EcosystemSkeleton({
  className,
  label = "Loading content",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label}
      className={cn(
        "animate-pulse rounded-xl bg-slate-200/80 motion-reduce:animate-none dark:bg-slate-800/80",
        className
      )}
    />
  );
}

export function EcosystemEmptyState({
  title,
  description,
  icon,
  action,
  className,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-5 py-8 text-center dark:border-slate-700 dark:bg-slate-900/50",
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-500 shadow-xs dark:bg-slate-800 dark:text-slate-300">
        {icon ?? <InboxIcon className="h-6 w-6" aria-hidden="true" />}
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-600 dark:text-slate-300">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function EcosystemErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  retryLabel = "Retry",
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-100 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <WarningIcon className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-0.5 text-sm opacity-90">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <EcosystemTouchButton variant="secondary" onClick={onRetry} className="shrink-0">
          <RefreshIcon className="h-4 w-4" aria-hidden="true" />
          {retryLabel}
        </EcosystemTouchButton>
      ) : null}
    </div>
  );
}

/**
 * Standardized CLS-safe responsive media frame with lazy loading and clean
 * fallback so slow mobile networks never suffer layout jumps.
 */
export function EcosystemResponsiveMedia({
  src,
  alt,
  aspectClass = "aspect-[16/9]",
  fallbackLabel,
  className,
}: {
  src?: string | null;
  alt: string;
  aspectClass?: string;
  fallbackLabel?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800",
        aspectClass,
        className
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
          {fallbackLabel ?? alt}
        </div>
      )}
    </div>
  );
}
