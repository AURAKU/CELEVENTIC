"use client";

import type { SVGProps } from "react";
import type { EcosystemIconId } from "@/lib/ecosystem/brand-registry";

export interface EcosystemIconProps extends SVGProps<SVGSVGElement> {
  iconId: EcosystemIconId;
  size?: number;
}

/**
 * Original Celeventic Ecosystem Vector Iconography.
 * Unified 24x24 grid, 1.85px rounded stroke caps, geometric brand consistency.
 * No proprietary assets copied from competing platforms.
 */
export function EcosystemProductIcon({
  iconId,
  size = 24,
  className,
  ...rest
}: EcosystemIconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
    ...rest,
  };

  switch (iconId) {
    case "brand-logo":
      return (
        <svg {...common}>
          <path d="M17.5 6.8A7.5 7.5 0 1 0 17.5 17.2" />
          <path d="M14.2 9.4A3.8 3.8 0 1 0 14.2 14.6" />
          <circle cx="17.8" cy="12" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      );

    case "contact-card":
      return (
        <svg {...common}>
          <rect x="2.75" y="5" width="18.5" height="14" rx="3" />
          <circle cx="8.5" cy="10.5" r="2.1" />
          <path d="M5.7 15.6c.7-1.4 1.8-2.1 2.8-2.1s2.1.7 2.8 2.1" />
          <path d="M14 9.5h4.2" />
          <path d="M14 13h3.2" />
        </svg>
      );

    case "celeme-bubble":
      return (
        <svg {...common}>
          <path d="M12 3.5c4.97 0 9 3.58 9 8 0 4.42-4.03 8-9 8-1.43 0-2.79-.3-4-.83L3.75 20l1.15-3.45A7.64 7.64 0 0 1 3 11.5c0-4.42 4.03-8 9-8Z" />
          <path d="M14.4 9.2A3.2 3.2 0 1 0 14.4 13.8" />
        </svg>
      );

    case "wallet":
      return (
        <svg {...common}>
          <rect x="3" y="5.5" width="18" height="13" rx="3" />
          <path d="M3 9.2h18" />
          <rect x="14.5" y="11.5" width="6.5" height="4" rx="1.4" />
          <circle cx="16.8" cy="13.5" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );

    case "pay-qr":
      return (
        <svg {...common}>
          <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8" />
          <path d="M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8" />
          <path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20H8" />
          <path d="M16 20h2.5a1.5 1.5 0 0 0 1.5-1.5V16" />
          <path d="M12 7.5v9" />
          <path d="M14.4 9.6c0-1-1.05-1.6-2.4-1.6s-2.4.6-2.4 1.6c0 1.1 1.05 1.5 2.4 1.85 1.35.35 2.4.75 2.4 1.85s-1.05 1.7-2.4 1.7-2.4-.7-2.4-1.7" />
        </svg>
      );

    case "find-radar":
      return (
        <svg {...common}>
          <path d="M12 20.5s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z" />
          <circle cx="12" cy="10.5" r="2.1" />
          <path d="M18.8 5.2a8.2 8.2 0 0 1 1.7 5.3" />
          <path d="M5.2 5.2a8.2 8.2 0 0 0-1.7 5.3" />
        </svg>
      );

    case "nfc-usb":
      return (
        <svg {...common}>
          <rect x="4" y="13" width="10" height="7" rx="1.8" />
          <path d="M7 13V9.5h4V13" />
          <path d="M14.5 9.5a3.8 3.8 0 0 1 0-5.4" />
          <path d="M17.2 11.4a6.8 6.8 0 0 1 0-9.2" />
          <circle cx="9" cy="16.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );

    case "storefront":
      return (
        <svg {...common}>
          <path d="M4 9.5 5.4 4.5h13.2L20 9.5" />
          <path d="M4 9.5a2.67 2.67 0 0 0 5.33 0 2.67 2.67 0 0 0 5.34 0 2.67 2.67 0 0 0 5.33 0" />
          <path d="M5.5 12v7.5h13V12" />
          <path d="M10 19.5V15h4v4.5" />
        </svg>
      );

    case "reward-star":
      return (
        <svg {...common}>
          <path d="m12 3.5 2.55 5.18 5.7.83-4.12 4.02.97 5.68L12 16.53 6.9 19.2l.97-5.68-4.12-4.02 5.7-.83L12 3.5Z" />
          <circle cx="12" cy="11.5" r="1.5" />
        </svg>
      );

    case "digital-ticket":
      return (
        <svg {...common}>
          <path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 1 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 1 0 0-4V7.5Z" />
          <path d="M10 6v12" strokeDasharray="2 2" />
        </svg>
      );

    case "identity-shield":
      return (
        <svg {...common}>
          <path d="M12 3.2 5 6.2v5.4c0 4.4 2.9 7.8 7 9.2 4.1-1.4 7-4.8 7-9.2V6.2L12 3.2Z" />
          <path d="m9.2 12.1 1.9 1.9 3.8-4.1" />
        </svg>
      );

    case "ai-spark":
      return (
        <svg {...common}>
          <path d="M12 3.2 14 9l5.8 2-5.8 2-2 5.8-2-5.8L4.2 11 10 9l2-5.8Z" />
          <circle cx="18.2" cy="5.8" r="1.1" fill="currentColor" stroke="none" />
        </svg>
      );

    case "studio-pen":
      return (
        <svg {...common}>
          <path d="m14.8 5.2 4 4L9.2 18.8H5.2v-4L14.8 5.2Z" />
          <path d="m12.8 7.2 4 4" />
        </svg>
      );

    case "marketplace-bag":
      return (
        <svg {...common}>
          <path d="M5.5 8.5h13l-1 11.2a1.6 1.6 0 0 1-1.6 1.3H8.1a1.6 1.6 0 0 1-1.6-1.3l-1-11.2Z" />
          <path d="M8.8 8.5V6.8a3.2 3.2 0 1 1 6.4 0v1.7" />
        </svg>
      );

    case "memory-vault":
      return (
        <svg {...common}>
          <rect x="3.5" y="5" width="17" height="14" rx="2.6" />
          <circle cx="8.8" cy="10" r="1.5" />
          <path d="m6 17 4.4-4.4 2.8 2.8 2.4-2.4L18.5 16" />
        </svg>
      );
  }
}
