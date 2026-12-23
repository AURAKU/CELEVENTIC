import { invitationFontVars } from "@/lib/invitation-fonts";
import { ReaderClient } from "./reader-client";

export const metadata = {
  title: "Memory book",
  robots: { index: false, follow: false },
};

export default async function MemorybookReaderPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  return (
    <div className={`${invitationFontVars} h-dvh bg-[#1c1916]`}>
      <ReaderClient publicId={publicId} />
    </div>
  );
}
