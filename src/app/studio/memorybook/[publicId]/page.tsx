import { redirect } from "next/navigation";
import { invitationFontVars } from "@/lib/invitation-fonts";
import { getSession } from "@/lib/auth";
import { StudioShell } from "@/components/memorybook-studio/studio-shell";

export const metadata = {
  title: "MemoryBook Studio",
  robots: { index: false, follow: false },
};

export default async function MemorybookEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string }>;
  searchParams: Promise<{ eventId?: string }>;
}) {
  const session = await getSession();
  const { publicId } = await params;
  if (!session?.user?.id) redirect(`/auth/login?callbackUrl=${encodeURIComponent(`/studio/memorybook/${publicId}`)}`);
  const { eventId } = await searchParams;
  return (
    <div className={invitationFontVars}>
      <StudioShell bookId={publicId} eventId={eventId ?? ""} />
    </div>
  );
}
