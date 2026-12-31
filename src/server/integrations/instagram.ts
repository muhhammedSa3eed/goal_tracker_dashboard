import { z } from "zod";
import {
  ProviderError,
  requestJson,
  toCount,
  type PlatformProvider,
  type ProviderErrorKind,
} from "@/server/integrations/provider";

/**
 * Instagram API with Instagram Login, for professional accounts.
 * https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login
 * Tokens travel in the query string, as documented, so URLs are never logged.
 */
const SCOPE = "instagram_business_basic";
const GRAPH_URL = "https://graph.instagram.com";
const API_VERSION = "v27.0";
const DAY_MS = 86_400_000;
/** Long-lived tokens last 60 days and can be renewed after 24 hours. */
const RENEW_AFTER_MS = 7 * DAY_MS;

const shortTokenSchema = z.object({
  access_token: z.string().min(1),
  permissions: z.union([z.string(), z.array(z.string())]).optional(),
});
const longTokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
});
const profileSchema = z.object({
  user_id: z.union([z.string().min(1), z.number()]).transform(String),
  username: z.string().min(1),
  followers_count: z.unknown(),
  media_count: z.unknown(),
});

/** Some responses are wrapped as `{ data: [ … ] }`, others are not. */
function unwrap(body: unknown): unknown {
  const data = (body as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? data[0] : body;
}

function classify(_status: number, body: unknown): ProviderErrorKind {
  const code = (body as { error?: { code?: number } } | null)?.error?.code;
  if (code === 190) return "RECONNECT";
  if (code !== undefined && [4, 17, 32, 613, 80002].includes(code)) {
    return "RATE_LIMITED";
  }
  if (code === 1 || code === 2) return "TEMPORARY";
  if (code === 10 || (code !== undefined && code >= 200 && code < 300)) {
    return "MISSING_PERMISSION";
  }
  return "UNEXPECTED";
}

async function requestLongToken(path: string, params: Record<string, string>) {
  const issuedAt = new Date();
  const parsed = longTokenSchema.safeParse(
    unwrap(
      await requestJson(
        `${GRAPH_URL}/${path}?${new URLSearchParams(params)}`,
        {},
        classify
      )
    )
  );
  if (!parsed.success) throw new ProviderError("UNEXPECTED");
  return {
    accessToken: parsed.data.access_token,
    refreshToken: null,
    issuedAt,
    expiresAt: new Date(issuedAt.getTime() + parsed.data.expires_in * 1000),
  };
}

export const instagram: PlatformProvider = {
  authorizeUrl(config, state) {
    const url = new URL("https://www.instagram.com/oauth/authorize");
    url.search = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      response_type: "code",
      scope: SCOPE,
      state,
    }).toString();
    return url.toString();
  },

  async exchangeCode(config, code) {
    const parsed = shortTokenSchema.safeParse(
      unwrap(
        await requestJson(
          "https://api.instagram.com/oauth/access_token",
          {
            method: "POST",
            body: new URLSearchParams({
              client_id: config.clientId,
              client_secret: config.clientSecret,
              grant_type: "authorization_code",
              redirect_uri: config.redirectUri,
              code,
            }),
          },
          classify
        )
      )
    );
    if (!parsed.success) throw new ProviderError("UNEXPECTED");
    const { access_token, permissions } = parsed.data;
    if (permissions !== undefined && !permissions.includes(SCOPE)) {
      throw new ProviderError("MISSING_PERMISSION");
    }
    return requestLongToken("access_token", {
      grant_type: "ig_exchange_token",
      client_secret: config.clientSecret,
      access_token,
    });
  },

  async renew(_config, current) {
    const now = Date.now();
    // An expired token cannot be renewed, only replaced by signing in again.
    if (current.expiresAt.getTime() <= now) throw new ProviderError("RECONNECT");
    if (now - current.issuedAt.getTime() < RENEW_AFTER_MS) return null;
    return requestLongToken("refresh_access_token", {
      grant_type: "ig_refresh_token",
      access_token: current.accessToken,
    });
  },

  async fetchProfile(accessToken) {
    const params = new URLSearchParams({
      fields: "user_id,username,followers_count,media_count",
      access_token: accessToken,
    });
    const parsed = profileSchema.safeParse(
      unwrap(
        await requestJson(`${GRAPH_URL}/${API_VERSION}/me?${params}`, {}, classify)
      )
    );
    if (!parsed.success) throw new ProviderError("UNEXPECTED");
    return {
      externalId: parsed.data.user_id,
      handle: parsed.data.username,
      followers: toCount(parsed.data.followers_count),
      // Not offered as a lifetime total by this API.
      views: null,
      postsCount: toCount(parsed.data.media_count),
    };
  },
};
