import type { PlatformConnection, Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { isConnectable } from "@/lib/platform-metrics";
import { PROVIDERS } from "@/server/integrations";
import { ProviderError, type TokenSet } from "@/server/integrations/provider";
import { open, seal } from "@/server/security/secret-box";
import { updateWithLease } from "@/server/services/sync-lease";
import type { SyncPlan } from "@/lib/sync-schedule";

/** The only place that reads or writes stored platform tokens. */

const context = (accountId: string, field: string) => `${accountId}:${field}`;

function sealTokens(accountId: string, tokens: TokenSet) {
  return {
    accessToken: seal(tokens.accessToken, context(accountId, "access")),
    refreshToken: tokens.refreshToken
      ? seal(tokens.refreshToken, context(accountId, "refresh"))
      : null,
    accessTokenIssuedAt: tokens.issuedAt,
    accessTokenExpiresAt: tokens.expiresAt,
  };
}

/** Store a new sign-in. It replaces any earlier one and ends its running sync. */
export async function saveNewConnection(
  db: Prisma.TransactionClient,
  accountId: string,
  tokens: TokenSet,
  plan: SyncPlan
) {
  const data = {
    ...sealTokens(accountId, tokens),
    ...plan,
    syncLeaseId: null,
    syncLeaseUntil: null,
  };
  await db.platformConnection.upsert({
    where: { socialAccountId: accountId },
    create: { socialAccountId: accountId, ...data },
    update: data,
  });
}

/** Store tokens renewed during a sync, if that sync still holds the account. */
export function saveRenewedTokens(
  accountId: string,
  leaseId: string,
  tokens: TokenSet
) {
  return updateWithLease(
    prisma,
    accountId,
    leaseId,
    sealTokens(accountId, tokens)
  );
}

export function readTokens(connection: PlatformConnection): TokenSet {
  const { socialAccountId: id, accessToken, refreshToken } = connection;
  try {
    return {
      accessToken: open(accessToken, context(id, "access")),
      refreshToken: refreshToken
        ? open(refreshToken, context(id, "refresh"))
        : null,
      issuedAt: connection.accessTokenIssuedAt,
      expiresAt: connection.accessTokenExpiresAt,
    };
  } catch {
    // Usually a changed TOKEN_ENCRYPTION_KEY: signing in again replaces it.
    throw new ProviderError("RECONNECT");
  }
}

/**
 * Prepare to end an account's access at the platform. Call the returned
 * function once the local tokens are gone; it never throws, because the local
 * removal must not depend on the platform.
 */
export async function prepareRevocation(accountId: string) {
  const connection = await prisma.platformConnection.findUnique({
    where: { socialAccountId: accountId },
    include: { socialAccount: { select: { platformId: true, platform: true } } },
  });
  if (!connection) return async () => {};
  const { platform, platformId } = connection.socialAccount;

  return async () => {
    try {
      const revoke = isConnectable(platform.slug)
        ? PROVIDERS[platform.slug].revoke
        : undefined;
      if (!revoke) return;
      // Google ends the whole grant, which another channel of the same Google
      // account may still be using.
      const others = await prisma.platformConnection.count({
        where: { socialAccount: { platformId } },
      });
      if (others === 0) await revoke(readTokens(connection));
    } catch (error) {
      console.error(
        "[RevokeFailed]",
        error instanceof ProviderError ? error.kind : "Unknown error"
      );
    }
  };
}
