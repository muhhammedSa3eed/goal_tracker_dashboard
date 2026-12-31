import { z } from "zod";
import {
  ProviderError,
  requestJson,
  toCount,
  type PlatformProvider,
  type ProviderConfig,
  type ProviderErrorKind,
} from "@/server/integrations/provider";

/**
 * YouTube Data API v3 with Google's OAuth 2.0 web server flow.
 * https://developers.google.com/youtube/v3/guides/auth/server-side-web-apps
 * One `channels.list` call costs 1 quota unit.
 */
const SCOPE = "https://www.googleapis.com/auth/youtube.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const CHANNELS_URL =
  "https://youtube.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true";
const RENEW_BEFORE_MS = 2 * 60_000;

const tokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
  refresh_token: z.string().min(1).optional(),
  scope: z.string().optional(),
});

const channelsSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        snippet: z.object({ customUrl: z.string().optional() }).optional(),
        statistics: z.object({
          subscriberCount: z.unknown(),
          viewCount: z.unknown(),
          videoCount: z.unknown(),
        }),
      })
    )
    .optional(),
});

function classifyToken(_status: number, body: unknown): ProviderErrorKind {
  const error = (body as { error?: unknown } | null)?.error;
  if (error === "invalid_grant") return "RECONNECT";
  if (
    error === "invalid_client" ||
    error === "unauthorized_client" ||
    error === "redirect_uri_mismatch"
  ) {
    return "SETUP";
  }
  return "UNEXPECTED";
}

function classifyApi(status: number, body: unknown): ProviderErrorKind {
  const reason = (
    body as { error?: { errors?: { reason?: string }[] } } | null
  )?.error?.errors?.[0]?.reason;
  if (reason === "quotaExceeded" || /RateLimit/i.test(reason ?? "")) {
    return "RATE_LIMITED";
  }
  if (reason === "accessNotConfigured") return "SETUP";
  if (status === 401 || reason === "insufficientPermissions") return "RECONNECT";
  return "UNEXPECTED";
}

async function requestToken(
  config: ProviderConfig,
  params: Record<string, string>
) {
  const issuedAt = new Date();
  const parsed = tokenSchema.safeParse(
    await requestJson(
      TOKEN_URL,
      {
        method: "POST",
        body: new URLSearchParams({
          client_id: config.clientId,
          client_secret: config.clientSecret,
          ...params,
        }),
      },
      classifyToken
    )
  );
  if (!parsed.success) throw new ProviderError("UNEXPECTED");
  const { access_token, expires_in, refresh_token, scope } = parsed.data;
  return {
    accessToken: access_token,
    refreshToken: refresh_token ?? null,
    issuedAt,
    expiresAt: new Date(issuedAt.getTime() + expires_in * 1000),
    scope,
  };
}

export const youtube: PlatformProvider = {
  authorizeUrl(config, state) {
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      response_type: "code",
      scope: SCOPE,
      state,
      // Both are needed for Google to return a refresh token every time.
      access_type: "offline",
      prompt: "consent",
    }).toString();
    return url.toString();
  },

  async exchangeCode(config, code) {
    const { scope, ...tokens } = await requestToken(config, {
      grant_type: "authorization_code",
      code,
      redirect_uri: config.redirectUri,
    });
    // Google lets people untick permissions on the consent screen.
    if (!scope?.split(" ").includes(SCOPE)) {
      throw new ProviderError("MISSING_PERMISSION");
    }
    if (!tokens.refreshToken) throw new ProviderError("UNEXPECTED");
    return tokens;
  },

  async renew(config, current) {
    if (current.expiresAt.getTime() - Date.now() > RENEW_BEFORE_MS) return null;
    if (!current.refreshToken) throw new ProviderError("RECONNECT");
    const { accessToken, refreshToken, issuedAt, expiresAt } =
      await requestToken(config, {
        grant_type: "refresh_token",
        refresh_token: current.refreshToken,
      });
    return {
      accessToken,
      // Usually omitted, which means the old one is still the one to keep.
      refreshToken: refreshToken ?? current.refreshToken,
      issuedAt,
      expiresAt,
    };
  },

  async fetchProfile(accessToken) {
    const parsed = channelsSchema.safeParse(
      await requestJson(
        CHANNELS_URL,
        { headers: { Authorization: `Bearer ${accessToken}` } },
        classifyApi
      )
    );
    if (!parsed.success) throw new ProviderError("UNEXPECTED");
    const channel = parsed.data.items?.[0];
    if (!channel) throw new ProviderError("NO_ACCOUNT");
    return {
      externalId: channel.id,
      handle: channel.snippet?.customUrl ?? null,
      followers: toCount(channel.statistics.subscriberCount),
      views: toCount(channel.statistics.viewCount),
      postsCount: toCount(channel.statistics.videoCount),
    };
  },

  async revoke(tokens) {
    await requestJson(
      REVOKE_URL,
      {
        method: "POST",
        body: new URLSearchParams({
          token: tokens.refreshToken ?? tokens.accessToken,
        }),
      },
      () => "UNEXPECTED"
    );
  },
};
