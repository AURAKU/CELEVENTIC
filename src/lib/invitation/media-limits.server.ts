import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_INVITATION_MEDIA_LIMITS as DEFAULT_LIMITS,
  type InvitationMediaLimits,
} from "./media-limits";

export type { InvitationMediaLimits } from "./media-limits";
export { DEFAULT_INVITATION_MEDIA_LIMITS } from "./media-limits";

const LIMITS_KEY = "invitation.media.limits";

async function loadLimits(): Promise<InvitationMediaLimits> {
  const row = await prisma.adminSetting.findUnique({ where: { key: LIMITS_KEY } });
  if (!row?.value || typeof row.value !== "object") return DEFAULT_LIMITS;
  return { ...DEFAULT_LIMITS, ...(row.value as Partial<InvitationMediaLimits>) };
}

export const getInvitationMediaLimits = unstable_cache(loadLimits, ["invitation-media-limits"], {
  revalidate: 120,
  tags: ["invitation-media-limits"],
});

export async function saveInvitationMediaLimits(limits: Partial<InvitationMediaLimits>) {
  const merged = { ...DEFAULT_LIMITS, ...limits };
  await prisma.adminSetting.upsert({
    where: { key: LIMITS_KEY },
    update: { value: merged, category: "invitations" },
    create: { key: LIMITS_KEY, value: merged, category: "invitations" },
  });
  return merged;
}
