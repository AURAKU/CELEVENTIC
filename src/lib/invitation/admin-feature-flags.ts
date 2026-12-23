export interface InvitationFeatureFlags {
  audioUpload: boolean;
  audioLibrary: boolean;
  videoUpload: boolean;
  slideshow: boolean;
  seating: boolean;
  qr: boolean;
  memoryVault: boolean;
  thankYouPage: boolean;
  rsvp: boolean;
  ticketing: boolean;
  contributions: boolean;
  vendorAccess: boolean;
  organizationAccess: boolean;
  templateMarketplace: boolean;
  userCreatedTemplates: boolean;
}

export const DEFAULT_INVITATION_FEATURE_FLAGS: InvitationFeatureFlags = {
  audioUpload: true,
  audioLibrary: true,
  videoUpload: true,
  slideshow: true,
  seating: true,
  qr: true,
  memoryVault: true,
  thankYouPage: true,
  rsvp: true,
  ticketing: true,
  contributions: true,
  vendorAccess: true,
  organizationAccess: true,
  templateMarketplace: true,
  userCreatedTemplates: true,
};

export function isInvitationFeatureEnabled(
  flags: InvitationFeatureFlags,
  key: keyof InvitationFeatureFlags
): boolean {
  return flags[key] !== false;
}
