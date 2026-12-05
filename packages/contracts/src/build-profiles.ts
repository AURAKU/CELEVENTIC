/** EAS / native build profiles */

export type MobileBuildProfile = "development" | "preview" | "production";

export interface MobileBuildProfileConfig {
  profile: MobileBuildProfile;
  apiEnvironment: "development" | "preview" | "production";
  distribution: "internal" | "store";
  liveFinancialEnabled: false | "gated";
}

export const MOBILE_BUILD_PROFILES: Record<MobileBuildProfile, MobileBuildProfileConfig> = {
  development: {
    profile: "development",
    apiEnvironment: "development",
    distribution: "internal",
    liveFinancialEnabled: false,
  },
  preview: {
    profile: "preview",
    apiEnvironment: "preview",
    distribution: "internal",
    liveFinancialEnabled: false,
  },
  production: {
    profile: "production",
    apiEnvironment: "production",
    distribution: "store",
    liveFinancialEnabled: "gated",
  },
};

/** iOS compilation requires macOS (EAS macOS workers preferred); Ubuntu EC2 cannot replace Xcode. */
export const IOS_BUILD_STRATEGY = "eas-macos-workers" as const;
export const ANDROID_BUILD_STRATEGY = "eas-or-linux-ci" as const;