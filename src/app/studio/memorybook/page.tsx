import { redirect } from "next/navigation";
import { invitationFontVars } from "@/lib/invitation-fonts";
import { getSession } from "@/lib/auth";
import { TemplateGallery } from "@/components/memorybook-studio/template-gallery";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export const metadata = {
  title: "MemoryBook Studio",
  robots: { index: false, follow: false },
};

export default async function MemorybookStudioPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/studio/memorybook");
  const { eventId } = await searchParams;
  return (
    <div className={`${invitationFontVars} space-y-4 px-4 py-4`}>
      <AppFamilyNav family="memories" />
      <TemplateGallery initialEventId={eventId ?? ""} />
    </div>
  );
}
