import Image from "next/image";
import { resolveMediaUrl, shouldUnoptimizeNextImage } from "@/lib/uploads/media-url";

/**
 * Shared cinematic window for the public event mini-site (`/e/[slug]`).
 *
 * Cover photos arrive as portraits, landscapes, and designed posters. A fixed
 * height + object-cover crops hair, seals, and poster edges. The photograph
 * stays fully visible (`object-contain`); leftover frame is filled with a
 * blurred copy of the same image so the window stays cinematic for any event.
 */
export function PublicEventHeroFrame({ src, alt }: { src: string; alt: string }) {
  const resolved = resolveMediaUrl(src) || src;
  const unoptimized = shouldUnoptimizeNextImage(resolved);

  return (
    <div className="relative h-64 overflow-hidden bg-slate-900 sm:h-80 lg:h-[28rem]">
      <Image
        src={resolved}
        alt=""
        fill
        aria-hidden
        priority
        sizes="100vw"
        unoptimized={unoptimized}
        className="pointer-events-none scale-110 object-cover object-center blur-2xl"
      />
      <Image
        src={resolved}
        alt={alt}
        fill
        priority
        sizes="100vw"
        unoptimized={unoptimized}
        className="object-contain object-center"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-slate-900/20 to-transparent" />
    </div>
  );
}
