import type { PlatformSlug } from "@/server/validators/social-account";

/** Platforms with an official API connection (Phase 09). */
export const CONNECTABLE_PLATFORMS = ["youtube", "instagram"] as const;
export type ConnectablePlatform = (typeof CONNECTABLE_PLATFORMS)[number];

export function isConnectable(slug: string): slug is ConnectablePlatform {
  return (CONNECTABLE_PLATFORMS as readonly string[]).includes(slug);
}

/**
 * Counts a connected account receives from its platform, so they cannot also be
 * typed in. Instagram has no lifetime views total, so that one stays manual.
 */
export const SYNCED_COUNTS: Record<
  PlatformSlug,
  readonly ("followers" | "views")[]
> = {
  youtube: ["followers", "views"],
  instagram: ["followers"],
  tiktok: [],
};
