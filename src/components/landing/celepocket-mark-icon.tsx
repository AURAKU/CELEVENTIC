import { useId } from "react";
import { cn } from "@/lib/utils";

/** Brand teals aligned with landing service marks (CeleYou / CeleMe family). */
const POCKET_TEAL = "#0B8A83";
const POCKET_TEAL_DEEP = "#086F69";
const POCKET_LIT = "#12A99A";

type CelePocketMarkIconProps = {
  className?: string;
};

/**
 * CelePocket landing tile mark.
 * Pocket silhouette + friendly agent face (antenna, eyes, smile).
 * Reads as “personal agent in your pocket”, not a generic user glyph or sparkles.
 */
export function CelePocketMarkIcon({ className }: CelePocketMarkIconProps) {
  const inkId = `celepocket-ink-${useId().replace(/:/g, "")}`;

  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("shrink-0", className)}
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id={inkId} x1="3" y1="20" x2="20" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={POCKET_TEAL_DEEP} />
          <stop offset="0.5" stopColor={POCKET_TEAL} />
          <stop offset="1" stopColor={POCKET_LIT} />
        </linearGradient>
      </defs>

      {/* Antenna */}
      <path
        d="M12 2.4v2.1"
        fill="none"
        stroke={`url(#${inkId})`}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="12" cy="2.1" r="1.05" fill={`url(#${inkId})`} />

      {/* Agent head */}
      <rect
        x="5.6"
        y="5.1"
        width="12.8"
        height="8.6"
        rx="3.2"
        fill={`url(#${inkId})`}
        fillOpacity="0.22"
        stroke={`url(#${inkId})`}
        strokeWidth="1.7"
      />
      {/* Ears */}
      <rect x="3.9" y="7.8" width="1.7" height="3.1" rx="0.85" fill={`url(#${inkId})`} />
      <rect x="18.4" y="7.8" width="1.7" height="3.1" rx="0.85" fill={`url(#${inkId})`} />
      {/* Eyes */}
      <circle cx="9.5" cy="9.2" r="1.15" fill={POCKET_TEAL_DEEP} />
      <circle cx="14.5" cy="9.2" r="1.15" fill={POCKET_TEAL_DEEP} />
      <circle cx="9.75" cy="9" r="0.35" fill="#F4FFFC" />
      <circle cx="14.75" cy="9" r="0.35" fill="#F4FFFC" />
      {/* Smile */}
      <path
        d="M9.7 11.55c.85.85 3.75.85 4.6 0"
        fill="none"
        stroke={POCKET_TEAL_DEEP}
        strokeWidth="1.45"
        strokeLinecap="round"
      />

      {/* Pocket body under the agent */}
      <path
        d="M5.2 14.2h13.6c.7 0 1.25.55 1.25 1.25v4.1c0 1.55-1.35 2.85-3 2.85H6.95c-1.65 0-3-1.3-3-2.85v-4.1c0-.7.55-1.25 1.25-1.25Z"
        fill={`url(#${inkId})`}
        fillOpacity="0.28"
        stroke={`url(#${inkId})`}
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {/* Pocket opening curve */}
      <path
        d="M6.6 14.2c1.35 1.55 9.45 1.55 10.8 0"
        fill="none"
        stroke={`url(#${inkId})`}
        strokeWidth="1.55"
        strokeLinecap="round"
      />
    </svg>
  );
}
