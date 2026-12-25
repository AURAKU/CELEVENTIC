import { randomUUID } from "node:crypto";
import { CREATOR_TERMS_VERSION } from "@/lib/creators/commission";
import { parseCreatorUsername } from "@/lib/creators/username";
import {
  CREATOR_LIVE_PAYOUTS_ENABLED,
  CREATOR_PAYOUT_UNAVAILABLE_REASON,
  publicPayoutEligibility,
} from "@/lib/creators/payout";
import type { CreatorProfileRecord, CreatorStore } from "./types";

export class CreatorOnboardingError extends Error {
  constructor(
    message: string,
    readonly code: string
  ) {
    super(message);
    this.name = "CreatorOnboardingError";
  }
}

export class CreatorProfileService {
  constructor(private readonly store: CreatorStore) {}

  async getMe(userId: string) {
    const profile = await this.store.getProfileByUserId(userId);
    const celeYouUsername = await this.store.findCeleYouUsername(userId);
    return {
      profile,
      celeYouUsername,
      onboarded: Boolean(profile?.termsAcceptedAt),
      payoutsEnabled: CREATOR_LIVE_PAYOUTS_ENABLED,
      payoutUnavailableReason: CREATOR_PAYOUT_UNAVAILABLE_REASON,
      termsVersion: CREATOR_TERMS_VERSION,
    };
  }

  async onboard(
    userId: string,
    input: {
      displayName: string;
      username: string;
      bio?: string;
      countryCode?: string;
      acceptTerms: boolean;
    }
  ): Promise<CreatorProfileRecord> {
    const user = await this.store.findUser(userId);
    if (!user) throw new CreatorOnboardingError("Account not found.", "user_missing");
    if (!input.acceptTerms) {
      throw new CreatorOnboardingError("Accept the creator terms and license rules to continue.", "terms_required");
    }
    const parsed = parseCreatorUsername(input.username);
    if (!parsed.ok) throw new CreatorOnboardingError("Choose a valid public username.", parsed.reason);
    if (await this.store.usernameTaken(parsed.username, userId)) {
      throw new CreatorOnboardingError("That creator username is taken.", "username_taken");
    }
    const existing = await this.store.getProfileByUserId(userId);
    const celeYouUsername = await this.store.findCeleYouUsername(userId);
    const displayName = input.displayName.trim() || user.name || parsed.username;
    if (displayName.length < 2) {
      throw new CreatorOnboardingError("Add a professional display name.", "display_name");
    }
    const profile: CreatorProfileRecord = {
      id: existing?.id ?? randomUUID(),
      userId,
      displayName,
      bio: input.bio?.trim() || null,
      username: parsed.username,
      countryCode: input.countryCode?.trim().toUpperCase() || existing?.countryCode || null,
      termsAcceptedAt: existing?.termsAcceptedAt ?? new Date(),
      termsVersion: CREATOR_TERMS_VERSION,
      celeYouUsername,
      payoutEligibility: publicPayoutEligibility(input.countryCode || existing?.countryCode),
      isVerified: existing?.isVerified ?? false,
      isPublic: existing?.isPublic ?? true,
      totalSales: existing?.totalSales ?? 0,
      createdAt: existing?.createdAt ?? new Date(),
    };
    const saved = await this.store.upsertProfile(profile);
    await this.store.audit({
      userId,
      action: existing ? "UPDATE" : "CREATE",
      entity: "DesignerProfile",
      entityId: saved.id,
      details: { username: saved.username, termsVersion: CREATOR_TERMS_VERSION },
    });
    return saved;
  }

  async updateProfile(
    userId: string,
    patch: Partial<Pick<CreatorProfileRecord, "displayName" | "bio" | "countryCode" | "isPublic">>
  ) {
    const existing = await this.store.getProfileByUserId(userId);
    if (!existing) throw new CreatorOnboardingError("Register as a creator first.", "not_onboarded");
    const next: CreatorProfileRecord = {
      ...existing,
      displayName: patch.displayName?.trim() || existing.displayName,
      bio: patch.bio !== undefined && patch.bio !== null ? patch.bio.trim() || null : existing.bio,
      countryCode: patch.countryCode ? patch.countryCode.trim().toUpperCase() : existing.countryCode,
      isPublic: patch.isPublic ?? existing.isPublic,
      payoutEligibility: publicPayoutEligibility(patch.countryCode || existing.countryCode),
    };
    return this.store.upsertProfile(next);
  }

  async publicStorefront(username: string) {
    const profile = await this.store.getProfileByUsername(username);
    if (!profile || !profile.isPublic) return null;
    const listed = await this.store.listTemplates({
      createdById: profile.userId,
      catalogueOnly: true,
      page: 1,
      limit: 24,
    });
    return {
      displayName: profile.displayName,
      username: profile.username,
      bio: profile.bio,
      isVerified: profile.isVerified,
      celeYouUsername: profile.celeYouUsername,
      templates: listed.items.map((row) => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        productType: row.productType,
        category: row.category,
        licenseType: row.licenseType,
        priceMinor: row.priceMinor,
        currency: row.currency,
        thumbnailUrl: row.thumbnailUrl,
        originOfficial: row.originOfficial,
      })),
      total: listed.total,
    };
  }
}
