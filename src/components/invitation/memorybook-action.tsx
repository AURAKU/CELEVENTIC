import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { memoryBookPublicPath, memoryBookPublicUrl } from "@/lib/memorybook-qr";
import { cn } from "@/lib/utils";

type MemoryBookInvitationActionProps = {
  publicId: string;
  /** Absolute site origin. Omit it to use the relative `/memorybook/{publicId}` path. */
  origin?: string;
  honoureeName?: string;
  label?: string;
  variant?: "light" | "dark";
  className?: string;
};

/**
 * Presentational funeral-invitation action.
 * Organizers place this beside an invitation. It only links to the MemoryBook URL.
 * It does not issue an admission credential and it does not render invitation pages.
 */
export function MemoryBookInvitationAction({
  publicId,
  origin,
  honoureeName,
  label,
  variant = "light",
  className,
}: MemoryBookInvitationActionProps) {
  let href = "";
  try {
    href = origin ? memoryBookPublicUrl(origin, publicId) : memoryBookPublicPath(publicId);
  } catch {
    return null;
  }
  const text = label ?? (honoureeName ? `MemoryBook for ${honoureeName}` : "Open the MemoryBook");
  const dark = variant === "dark";

  return (
    <div className={cn("flex flex-col items-start gap-1.5", className)}>
      <Button
        asChild
        variant="outline"
        size="sm"
        className={dark ? "border-white/40 bg-transparent text-white hover:bg-white/10" : undefined}
      >
        <a href={href} data-memorybook-action="open" data-memorybook-public-id={publicId}>
          <BookOpen className="h-4 w-4" aria-hidden />
          {text}
        </a>
      </Button>
      <p className={cn("text-xs leading-relaxed", dark ? "text-white/70" : "text-slate-500")}>
        Opens the memorial book. This link is not an admission pass.
      </p>
    </div>
  );
}
