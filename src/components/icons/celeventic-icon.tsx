import type { SVGProps } from "react";
import { cn } from "@/lib/utils";
import {
  CELEVENTIC_ICONS,
  type CeleventicIconId,
  type IconSize,
  type IconVariant,
} from "@/lib/icons/registry";
import styles from "./celeventic-icon.module.css";

export type { CeleventicIconId, IconSize, IconVariant };

export interface CeleventicIconProps extends Omit<SVGProps<SVGSVGElement>, "id"> {
  id: CeleventicIconId;
  size?: IconSize | number;
  tone?: IconVariant;
  /** Visible accessible name. Omit when a parent control already names the action. */
  title?: string;
  /** Scan corners ease in and out. Ignored when the user prefers reduced motion. */
  motion?: boolean;
}

function paint(fill: "none" | "soft" | "solid", tone: IconVariant, accent: string) {
  if (fill === "none") return { color: "none", opacity: undefined as number | undefined };
  if (tone === "duotone") {
    return { color: accent, opacity: fill === "soft" ? 0.34 : 1 };
  }
  return { color: "currentColor", opacity: fill === "soft" ? 0.34 : 1 };
}

/**
 * Single renderer for the Celeventic icon family.
 * Size and tone never change the silhouette.
 */
export function CeleventicIcon({
  id,
  size = 24,
  tone = "duotone",
  title,
  motion = false,
  className,
  strokeWidth = 1.7,
  ...rest
}: CeleventicIconProps) {
  const icon = CELEVENTIC_ICONS[id];
  const labeled = Boolean(title);

  if (icon.lockedAsset) {
    void rest;
    const px = typeof size === "number" ? size : 24;
    return (
      // Official founder-locked production mark. Never regenerate as SVG geometry.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={icon.lockedAsset}
        width={px}
        height={px}
        alt={labeled ? title : ""}
        className={cn("shrink-0 object-contain", className)}
        role={labeled ? "img" : undefined}
        aria-hidden={labeled ? undefined : true}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
      role={labeled ? "img" : undefined}
      aria-hidden={labeled ? undefined : true}
      aria-label={labeled ? title : undefined}
      {...rest}
    >
      {labeled ? <title>{title}</title> : null}
      {icon.marks.map((mark, index) => {
        const fill = paint(mark.fill, tone, icon.accent);
        const stroke = mark.stroke === false ? "none" : "currentColor";
        const scan = motion && "motion" in icon && icon.motion === "scan" && mark.motion;
        const className = scan ? styles.scanPart : undefined;
        if (mark.d) {
          return (
            <path
              key={index}
              d={mark.d}
              fill={fill.color}
              fillOpacity={fill.opacity}
              stroke={stroke}
              strokeDasharray={mark.dash ? "1.6 1.6" : undefined}
              className={className}
            />
          );
        }
        if (mark.r != null) {
          return (
            <circle
              key={index}
              cx={mark.cx}
              cy={mark.cy}
              r={mark.r}
              fill={fill.color}
              fillOpacity={fill.opacity}
              stroke={stroke}
              className={className}
            />
          );
        }
        return (
          <rect
            key={index}
            x={mark.x}
            y={mark.y}
            width={mark.w}
            height={mark.h}
            rx={mark.rx}
            fill={fill.color}
            fillOpacity={fill.opacity}
            stroke={stroke}
            className={className}
          />
        );
      })}
    </svg>
  );
}
