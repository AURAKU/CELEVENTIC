import { invitationFontVars } from "@/lib/invitation-fonts";
import { ReaderClient } from "./reader-client";

export const metadata = {
  title: "Memory book",
  robots: { index: false, follow: false },
};

export default async function MemorybookReaderPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { publicId } = await params;
  const { preview } = await searchParams;
  return (
    <div className={`${invitationFontVars} h-dvh bg-[#1c1916]`}>
      <ReaderClient publicId={publicId} preview={preview === "1"} />
    </div>
  );
}
