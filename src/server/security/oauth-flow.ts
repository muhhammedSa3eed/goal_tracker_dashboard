import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { locales } from "@/i18n/config";
import { CONNECTABLE_PLATFORMS } from "@/lib/platform-metrics";
import { open, seal } from "@/server/security/secret-box";

/** Short-lived, single-use record of a sign-in the owner started. */
export const OAUTH_COOKIE = "content_hub_oauth";
export const OAUTH_TTL_SECONDS = 600;
const CONTEXT = "oauth-flow";

const flowSchema = z.object({
  state: z.string().min(1),
  platform: z.enum(CONNECTABLE_PLATFORMS),
  accountId: z.string().min(1),
  locale: z.enum(locales),
  expiresAt: z.number(),
});
export type OAuthFlow = z.infer<typeof flowSchema>;

export function sealFlow(flow: Omit<OAuthFlow, "expiresAt">) {
  return seal(
    JSON.stringify({ ...flow, expiresAt: Date.now() + OAUTH_TTL_SECONDS * 1000 }),
    CONTEXT
  );
}

/** The started sign-in, or null if it is missing, altered, or expired. */
export function openFlow(cookie: string | undefined): OAuthFlow | null {
  if (!cookie) return null;
  try {
    const flow = flowSchema.parse(JSON.parse(open(cookie, CONTEXT)));
    return flow.expiresAt > Date.now() ? flow : null;
  } catch {
    return null;
  }
}

export function sameState(expected: string, received: string | null) {
  const a = Buffer.from(expected);
  const b = Buffer.from(received ?? "");
  return a.length === b.length && timingSafeEqual(a, b);
}
