import { CeleYouBrandMark } from "@/components/digital-business-card/celeyou-brand-mark";

export function HardwareProductMark({ photoUrl, name }: { photoUrl?: string | null; name: string }) {
  if (photoUrl) {
    return (
      // Admin-uploaded approved photography only.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={photoUrl} alt={name} className="h-40 w-full rounded-2xl object-cover" />
    );
  }
  return (
    <div className="flex h-40 items-center justify-center rounded-2xl bg-[#073F3C]">
      <CeleYouBrandMark className="h-16 w-16" />
    </div>
  );
}
