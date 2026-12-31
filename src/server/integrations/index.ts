import type { ConnectablePlatform } from "@/lib/platform-metrics";
import { instagram } from "@/server/integrations/instagram";
import type {
  PlatformProvider,
  ProviderConfig,
} from "@/server/integrations/provider";
import { youtube } from "@/server/integrations/youtube";
import { hasEncryptionKey } from "@/server/security/secret-box";

export const PROVIDERS: Record<ConnectablePlatform, PlatformProvider> = {
  youtube,
  instagram,
};

/** Origin the app is opened at; OAuth redirect URIs are built from it. */
export function getAppOrigin(): string | null {
  try {
    return new URL(
      process.env.APP_BASE_URL || process.env.BETTER_AUTH_URL || ""
    ).origin;
  } catch {
    return null;
  }
}

/** A platform's credentials, or null until its setup is complete. */
export function getProviderConfig(
  platform: ConnectablePlatform
): ProviderConfig | null {
  const [clientId, clientSecret] =
    platform === "youtube"
      ? [process.env.YOUTUBE_CLIENT_ID, process.env.YOUTUBE_CLIENT_SECRET]
      : [process.env.INSTAGRAM_APP_ID, process.env.INSTAGRAM_APP_SECRET];
  const origin = getAppOrigin();
  if (!clientId || !clientSecret || !origin || !hasEncryptionKey()) return null;
  return {
    clientId,
    clientSecret,
    redirectUri: `${origin}/api/connect/${platform}/callback`,
  };
}
