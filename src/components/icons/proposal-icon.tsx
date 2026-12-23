"use client";

import type { SVGProps } from "react";
import { cn } from "@/lib/utils";
import {
  getIconProposal,
  type IconProposalId,
} from "@/lib/icons/proposals";
import type { IconSize, IconVariant } from "@/lib/icons/registry";
import styles from "./celeventic-icon.module.css";

function paint(fill: "none" | "soft" | "solid", tone: IconVariant, accent: string) {
  if (fill === "none") return { color: "none", opacity: undefined as number | undefined };
  if (tone === "duotone") {
    return { color: accent, opacity: fill === "soft" ? 0.34 : 1 };
  }
  return { color: "currentColor", opacity: fill === "soft" ? 0.34 : 1 };
}

export function ProposalIcon({
  id,
  size = 24,
  tone = "duotone",
  title,
  motion = false,
  className,
  strokeWidth = 1.7,
  ...rest
}: {
  id: IconProposalId;
  size?: IconSize | number;
  tone?: IconVariant;
  title?: string;
  motion?: boolean;
} & Omit<SVGProps<SVGSVGElement>, "id">) {
  const proposal = getIconProposal(id);
  const icon = proposal.definition;
  const labeled = Boolean(title);

  if (proposal.renderMode === "colored") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={cn("shrink-0", className)}
        role={labeled ? "img" : undefined}
        aria-hidden={labeled ? undefined : true}
        aria-label={labeled ? title : undefined}
        {...rest}
      >
        {labeled ? <title>{title}</title> : null}
        <circle cx="12" cy="2.2" r="1.1" fill="#2563EB" />
        <path d="M12 3.3v1.6" stroke="#2563EB" strokeWidth={strokeWidth} strokeLinecap="round" />
        <rect x="5.4" y="5.4" width="13.2" height="11.2" rx="3.4" fill="#3B82F6" />
        <rect x="3.6" y="9.2" width="1.8" height="3.4" rx="0.9" fill="#1D4ED8" />
        <rect x="18.6" y="9.2" width="1.8" height="3.4" rx="0.9" fill="#1D4ED8" />
        <circle cx="9.4" cy="10.4" r="1.35" fill="#EFF6FF" />
        <circle cx="14.6" cy="10.4" r="1.35" fill="#EFF6FF" />
        <circle cx="9.4" cy="10.4" r="0.55" fill="#1E3A8A" />
        <circle cx="14.6" cy="10.4" r="0.55" fill="#1E3A8A" />
        <path
          d="M9.6 13.4c.9.95 3.9.95 4.8 0"
          stroke="#DBEAFE"
          strokeWidth={1.6}
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    );
  }

  if (proposal.renderMode === "glass") {
    const gid = `cpg-${String(size)}`;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={cn("shrink-0", className)}
        role={labeled ? "img" : undefined}
        aria-hidden={labeled ? undefined : true}
        aria-label={labeled ? title : undefined}
        {...rest}
      >
        {labeled ? <title>{title}</title> : null}
        <defs>
          <linearGradient id={`${gid}-head`} x1="5" y1="5" x2="19" y2="17" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity={0.95} />
            <stop offset="55%" stopColor="#7DD3FC" stopOpacity={0.72} />
            <stop offset="100%" stopColor="#0284C7" stopOpacity={0.55} />
          </linearGradient>
          <linearGradient id={`${gid}-shine`} x1="7" y1="6" x2="14" y2="12" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.75} />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
          </linearGradient>
        </defs>
        <circle cx="12" cy="2.2" r="1.05" fill="#38BDF8" fillOpacity={0.9} />
        <path d="M12 3.25v1.55" stroke="#7DD3FC" strokeWidth={1.6} strokeLinecap="round" />
        <rect
          x="5.4"
          y="5.4"
          width="13.2"
          height="11.2"
          rx="3.4"
          fill={`url(#${gid}-head)`}
          stroke="#BAE6FD"
          strokeWidth={1.2}
        />
        <path
          d="M7.2 7.2c1.8-1.2 4.2-1.5 6.2-.6"
          stroke={`url(#${gid}-shine)`}
          strokeWidth={2.2}
          strokeLinecap="round"
          fill="none"
        />
        <rect
          x="3.6"
          y="9.2"
          width="1.8"
          height="3.4"
          rx="0.9"
          fill="#7DD3FC"
          fillOpacity={0.75}
          stroke="#BAE6FD"
          strokeWidth={0.8}
        />
        <rect
          x="18.6"
          y="9.2"
          width="1.8"
          height="3.4"
          rx="0.9"
          fill="#7DD3FC"
          fillOpacity={0.75}
          stroke="#BAE6FD"
          strokeWidth={0.8}
        />
        <circle cx="9.4" cy="10.4" r="1.4" fill="#FFFFFF" fillOpacity={0.92} />
        <circle cx="14.6" cy="10.4" r="1.4" fill="#FFFFFF" fillOpacity={0.92} />
        <circle cx="9.55" cy="10.55" r="0.55" fill="#0C4A6E" />
        <circle cx="14.75" cy="10.55" r="0.55" fill="#0C4A6E" />
        <path
          d="M9.6 13.45c.95 1 3.85 1 4.8 0"
          stroke="#0369A1"
          strokeOpacity={0.75}
          strokeWidth={1.5}
          strokeLinecap="round"
          fill="none"
        />
      </svg>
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
        const scan = motion && icon.motion === "scan" && mark.motion;
        const partClass = scan ? styles.scanPart : undefined;
        if (mark.d) {
          return (
            <path
              key={index}
              d={mark.d}
              fill={fill.color}
              fillOpacity={fill.opacity}
              stroke={stroke}
              strokeDasharray={mark.dash ? "1.6 1.6" : undefined}
              className={partClass}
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
              className={partClass}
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
            className={partClass}
          />
        );
      })}
    </svg>
  );
}
