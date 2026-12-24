import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Fits the editor chrome to the device. Artwork width/height stay on the canvas
 * data model — this wrapper never crops or rewrites saved designs.
 */
export function StudioViewport({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("studio-fit", className)} data-studio-viewport="" {...props} />;
}
