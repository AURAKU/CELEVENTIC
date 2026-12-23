import { useId } from "react";
import { cn } from "@/lib/utils";
import {
  CELEYOU_BRAND_TEAL,
  CELEYOU_BRAND_TEAL_DEEP,
} from "@/components/digital-business-card/celeyou-brand-mark";

/**
 * Lit face of the CeleYou orb. Not a separate brand color.
 * The deep and mid stops are the official CeleYou inks.
 */
const CELEME_MARK_LIT = "#12A99A";

type CeleMeMarkIconProps = {
  className?: string;
};

/**
 * CeleMe launcher monogram. A sibling of the CeleYou orb: same tile box,
 * same teal, the same optical mass, drawn as the word "Me".
 * The bar of the e runs just past the bowl, so messaging is suggested
 * without a chat bubble and without the CeleYou card or swoosh.
 */
export function CeleMeMarkIcon({ className }: CeleMeMarkIconProps) {
  const inkId = `celeme-ink-${useId().replace(/:/g, "")}`;

  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("shrink-0", className)}
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id={inkId} x1="2" y1="19" x2="21" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={CELEYOU_BRAND_TEAL_DEEP} />
          <stop offset="0.46" stopColor={CELEYOU_BRAND_TEAL} />
          <stop offset="1" stopColor={CELEME_MARK_LIT} />
        </linearGradient>
      </defs>
      <path
        d="M2.55 18.85 V5.45 L6.55 12.15 L10.55 5.45 V18.85"
        fill="none"
        stroke={`url(#${inkId})`}
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M20.7 9.35 A4.7 4.7 0 1 0 20.7 15.05"
        fill="none"
        stroke={`url(#${inkId})`}
        strokeWidth="2.7"
        strokeLinecap="round"
      />
      <path
        d="M12.15 12.2 H21.7"
        fill="none"
        stroke={`url(#${inkId})`}
        strokeWidth="2.7"
        strokeLinecap="round"
      />
    </svg>
  );
}
