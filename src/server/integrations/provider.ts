/** Shared contract of the official platform APIs (Phase 09). */

export type ProviderErrorKind =
  /** The token is dead: the owner must connect again. */
  | "RECONNECT"
  /** Quota or rate limit reached: try again later. */
  | "RATE_LIMITED"
  /** Timeout, network problem, or platform outage: try again later. */
  | "TEMPORARY"
  /** The app's credentials or API access are not set up correctly. */
  | "SETUP"
  /** Consent was given without the permission the app needs. */
  | "MISSING_PERMISSION"
  /** The signed-in user has no channel or professional account. */
  | "NO_ACCOUNT"
  /** Anything else, including answers in an unexpected shape. */
  | "UNEXPECTED";

/** Carries only a category: provider responses and URLs can contain tokens. */
export class ProviderError extends Error {
  readonly kind: ProviderErrorKind;

  constructor(kind: ProviderErrorKind) {
    super(kind);
    this.kind = kind;
    this.name = "ProviderError";
  }
}

export type ProviderConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
};

export type TokenSet = {
  accessToken: string;
  refreshToken: string | null;
  issuedAt: Date;
  expiresAt: Date;
};

export type ProviderProfile = {
  externalId: string;
  handle: string | null;
  /** Null when the platform does not provide the count. */
  followers: number | null;
  views: number | null;
  postsCount: number | null;
};

export type PlatformProvider = {
  authorizeUrl(config: ProviderConfig, state: string): string;
  exchangeCode(config: ProviderConfig, code: string): Promise<TokenSet>;
  /** New tokens when the current ones are due for renewal, otherwise null. */
  renew(config: ProviderConfig, tokens: TokenSet): Promise<TokenSet | null>;
  fetchProfile(accessToken: string): Promise<ProviderProfile>;
  revoke?(tokens: TokenSet): Promise<void>;
};

const TIMEOUT_MS = 10_000;

/** Call a provider and return its JSON, or throw a categorized error. */
export async function requestJson(
  url: string,
  init: RequestInit,
  classify: (status: number, body: unknown) => ProviderErrorKind
): Promise<unknown> {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    body = await response.json().catch(() => null);
  } catch {
    throw new ProviderError("TEMPORARY");
  }
  if (response.ok) return body;
  if (response.status === 429) throw new ProviderError("RATE_LIMITED");
  if (response.status >= 500) throw new ProviderError("TEMPORARY");
  throw new ProviderError(classify(response.status, body));
}

const MAX_COUNT = 2_147_483_647;

/** A count the database can store; anything else is treated as not provided. */
export function toCount(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (value === "") return null;
  const count = Number(value);
  return Number.isInteger(count) && count >= 0 && count <= MAX_COUNT
    ? count
    : null;
}
