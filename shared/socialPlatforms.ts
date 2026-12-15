/** Platforms the post composer can target. */
export const COMPOSER_PLATFORMS = [
  "bluesky",
  "mastodon",
  "twitter",
  "instagram",
  "linkedin",
  "facebook",
  "tiktok",
] as const;

export type ComposerPlatform = (typeof COMPOSER_PLATFORMS)[number];

/**
 * Platforms with a server-side provider that actually posts. Every other
 * platform is copy-and-automation only. Must match the registered providers
 * (asserted in server/deadFeatureCleanup.test.ts).
 */
export const NATIVE_PUBLISH_PLATFORMS: readonly ComposerPlatform[] = [
  "bluesky",
  "mastodon",
];
