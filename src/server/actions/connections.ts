"use server";

import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { isLocale } from "@/i18n/config";
import type { ActionResult } from "@/lib/errors";
import { isConnectable } from "@/lib/platform-metrics";
import { revalidateDashboard } from "@/server/actions/revalidate";
import { requireSession } from "@/server/actions/session";
import { prisma } from "@/server/db/prisma";
import { getAppOrigin, getProviderConfig, PROVIDERS } from "@/server/integrations";
import { OAUTH_COOKIE, OAUTH_TTL_SECONDS, sealFlow } from "@/server/security/oauth-flow";
import { disconnectAccount, syncAccount } from "@/server/services/connections";
import { connectionInputSchema } from "@/server/validators/social-account";

/** Start signing in to a platform; the browser then opens the returned URL. */
export async function startConnectionAction(
  input: unknown,
  locale: string
): Promise<ActionResult<{ url: string }>> {
  await requireSession();
  const fail = (message: string): ActionResult<never> => ({
    ok: false,
    error: { code: "CONFLICT", message },
  });

  const parsed = connectionInputSchema.safeParse(input);
  if (!parsed.success || !isLocale(locale)) return fail("UNEXPECTED");
  const account = await prisma.socialAccount.findUnique({
    where: { id: parsed.data.id },
    select: { id: true, platform: { select: { slug: true } } },
  });
  if (!account || !isConnectable(account.platform.slug)) return fail("NOT_FOUND");
  const platform = account.platform.slug;
  const config = getProviderConfig(platform);
  if (!config) return fail("SETUP");

  // The platform returns to this origin; from another one the cookie is lost.
  const origin = getAppOrigin();
  if ((await headers()).get("origin") !== origin) return fail("WRONG_ORIGIN");

  const state = randomBytes(32).toString("base64url");
  (await cookies()).set(
    OAUTH_COOKIE,
    sealFlow({ state, platform, accountId: account.id, locale }),
    {
      httpOnly: true,
      secure: origin?.startsWith("https:"),
      sameSite: "lax",
      path: "/api/connect",
      maxAge: OAUTH_TTL_SECONDS,
    }
  );
  return {
    ok: true,
    data: { url: PROVIDERS[platform].authorizeUrl(config, state) },
  };
}

export async function syncAccountAction(input: unknown) {
  await requireSession();
  const result = await syncAccount(input);
  // Also after a failure: the account's status and last error are shown.
  revalidateDashboard();
  return result;
}

export async function disconnectAccountAction(input: unknown) {
  await requireSession();
  const result = await disconnectAccount(input);
  if (result.ok) revalidateDashboard();
  return result;
}
