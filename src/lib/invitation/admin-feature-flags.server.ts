import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";

import {
  DEFAULT_INVITATION_FEATURE_FLAGS,
  type InvitationFeatureFlags,
} from "./admin-feature-flags";

export {
  DEFAULT_INVITATION_FEATURE_FLAGS,
  isInvitationFeatureEnabled,
} from "./admin-feature-flags";

export type {
  InvitationFeatureFlags,
} from "./admin-feature-flags";

const FLAGS_KEY = "invitation.feature.flags";

async function loadFlags(): Promise<InvitationFeatureFlags> {
  const row = await prisma.adminSetting.findUnique({ where: { key: FLAGS_KEY } });
  if (!row?.value || typeof row.value !== "object") return DEFAULT_INVITATION_FEATURE_FLAGS;
  return { ...DEFAULT_INVITATION_FEATURE_FLAGS, ...(row.value as Partial<InvitationFeatureFlags>) };
}

export const getInvitationFeatureFlags = unstable_cache(loadFlags, ["invitation-feature-flags"], {
  revalidate: 60,
  tags: ["invitation-feature-flags"],
});

export async function saveInvitationFeatureFlags(flags: Partial<InvitationFeatureFlags>) {
  const merged = { ...DEFAULT_INVITATION_FEATURE_FLAGS, ...flags };
  await prisma.adminSetting.upsert({
    where: { key: FLAGS_KEY },
    update: { value: merged, category: "invitations" },
    create: { key: FLAGS_KEY, value: merged, category: "invitations" },
  });
  return merged;
}
