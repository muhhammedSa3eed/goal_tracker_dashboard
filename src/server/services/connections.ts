import { Prisma, type SyncTrigger } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { AppError, toActionError, type ActionResult } from "@/lib/errors";
import { isConnectable, type ConnectablePlatform } from "@/lib/platform-metrics";
import { getProviderConfig, PROVIDERS } from "@/server/integrations";
import {
  ProviderError,
  type ProviderErrorKind,
  type ProviderProfile,
} from "@/server/integrations/provider";
import {
  prepareRevocation,
  readTokens,
  saveNewConnection,
  saveRenewedTokens,
} from "@/server/services/connection-tokens";
import { refreshAutomaticGoals } from "@/server/services/goal-automation";
import { getSettings } from "@/server/services/settings";
import {
  finishLease,
  LeaseLostError,
  takeLease,
} from "@/server/services/sync-lease";
import {
  planAfterFailure,
  planAfterSuccess,
  RATE_LIMIT_PAUSE_MINUTES,
} from "@/lib/sync-schedule";
import {
  connectionInputSchema,
  normalizeHandle,
} from "@/server/validators/social-account";

/** Minimum time between two attempts to sync one account by hand. */
const SYNC_COOLDOWN_MS = 60_000;

export type ConnectOutcome =
  | "connected"
  | "WRONG_ACCOUNT"
  | "ALREADY_LINKED"
  | "NOT_FOUND"
  | ProviderErrorKind;

function errorKind(error: unknown): ProviderErrorKind {
  if (error instanceof ProviderError) return error.kind;
  console.error(
    "[PlatformSync]",
    error instanceof Error ? error.name : "Unknown error"
  );
  return "UNEXPECTED";
}

async function saveProfile(
  tx: Prisma.TransactionClient,
  accountId: string,
  profile: ProviderProfile,
  trigger: SyncTrigger,
  startedAt: Date
) {
  const now = new Date();
  await tx.socialAccount.update({
    where: { id: accountId },
    data: {
      externalAccountId: profile.externalId,
      connectionStatus: "CONNECTED",
      lastSyncedAt: now,
    },
  });
  await tx.metricSnapshot.create({
    data: {
      socialAccountId: accountId,
      recordedAt: now,
      followers: profile.followers,
      views: profile.views,
      postsCount: profile.postsCount,
      rawPayload: { source: "api" },
    },
  });
  await tx.syncLog.create({
    data: {
      socialAccountId: accountId,
      status: "SUCCESS",
      trigger,
      startedAt,
      finishedAt: now,
    },
  });
}

/**
 * Finish signing in: trade the code for tokens, make sure it is the account the
 * owner added, then save the tokens and a first measurement together.
 */
export async function completeConnection(
  platform: ConnectablePlatform,
  accountId: string,
  code: string
): Promise<{ outcome: ConnectOutcome; foundHandle?: string }> {
  const startedAt = new Date();
  try {
    const config = getProviderConfig(platform);
    if (!config) return { outcome: "SETUP" };
    const account = await prisma.socialAccount.findFirst({
      where: { id: accountId, platform: { slug: platform } },
      select: { id: true, handle: true },
    });
    if (!account) return { outcome: "NOT_FOUND" };

    const provider = PROVIDERS[platform];
    const tokens = await provider.exchangeCode(config, code);
    const profile = await provider.fetchProfile(tokens.accessToken);
    // Refused tokens are dropped here and never stored.
    if (!profile.handle || normalizeHandle(profile.handle) !== account.handle) {
      return {
        outcome: "WRONG_ACCOUNT",
        foundHandle: profile.handle ? normalizeHandle(profile.handle) : undefined,
      };
    }

    const { syncIntervalMinutes } = await getSettings();
    await prisma.$transaction(async (tx) => {
      await saveNewConnection(
        tx,
        account.id,
        tokens,
        planAfterSuccess(new Date(), syncIntervalMinutes)
      );
      await saveProfile(tx, account.id, profile, "CONNECT", startedAt);
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { outcome: "ALREADY_LINKED" };
    }
    return { outcome: errorKind(error) };
  }
  await refreshAutomaticGoals();
  return { outcome: "connected" };
}

/**
 * Fetch one account's current counts while holding its lease. A failure is
 * logged and never changes saved counts; only a dead token marks the account as
 * needing a new sign-in. Returns null on success, or why nothing was saved.
 */
async function runSync(
  accountId: string,
  trigger: SyncTrigger
): Promise<ProviderErrorKind | "SKIPPED" | null> {
  const isScheduled = trigger === "SCHEDULED";
  const startedAt = new Date();
  const leaseId = await takeLease(
    accountId,
    isScheduled ? { platforms: (await getSettings()).syncPlatforms } : null
  );
  if (!leaseId) return "SKIPPED";

  // Read after taking the lease, so these are the tokens it protects.
  const account = await prisma.socialAccount.findUnique({
    where: { id: accountId },
    include: { platform: true, connection: true },
  });
  if (!account?.connection) return "SKIPPED";

  try {
    if (!isConnectable(account.platform.slug)) {
      throw new ProviderError("UNEXPECTED");
    }
    const config = getProviderConfig(account.platform.slug);
    if (!config) throw new ProviderError("SETUP");
    const provider = PROVIDERS[account.platform.slug];
    let tokens = readTokens(account.connection);
    const renewed = await provider.renew(config, tokens);
    if (renewed) {
      // Saved at once, so a failed fetch never loses a renewed token.
      await saveRenewedTokens(accountId, leaseId, renewed);
      tokens = renewed;
    }
    const profile = await provider.fetchProfile(tokens.accessToken);
    if (profile.externalId !== account.externalAccountId) {
      throw new ProviderError("RECONNECT");
    }
    // Read now, not at the start: the interval may have changed meanwhile.
    const { syncIntervalMinutes } = await getSettings();
    await prisma.$transaction(async (tx) => {
      const plan = planAfterSuccess(new Date(), syncIntervalMinutes);
      await finishLease(tx, accountId, leaseId, plan);
      await saveProfile(tx, accountId, profile, trigger, startedAt);
    });
  } catch (error) {
    if (error instanceof LeaseLostError) return "SKIPPED";
    const kind = errorKind(error);
    const now = new Date();
    const settings = await getSettings();
    // A failed manual try leaves the schedule alone, except after a limit.
    const plan =
      isScheduled || kind === "RATE_LIMITED"
        ? planAfterFailure(
            kind,
            account.connection.failedAttempts,
            now,
            settings.syncIntervalMinutes,
            settings.autoRetryEnabled ? settings.retryAttempts : 0
          )
        : {};
    try {
      await prisma.$transaction(async (tx) => {
        await finishLease(tx, accountId, leaseId, plan);
        await tx.syncLog.create({
          data: {
            socialAccountId: accountId,
            status: "FAILED",
            trigger,
            message: kind,
            startedAt,
            finishedAt: now,
          },
        });
        if (kind === "RECONNECT") {
          await tx.socialAccount.update({
            where: { id: accountId },
            data: { connectionStatus: "ERROR" },
          });
        }
      });
    } catch (saveError) {
      if (saveError instanceof LeaseLostError) return "SKIPPED";
      throw saveError;
    }
    return kind;
  }
  await refreshAutomaticGoals();
  return null;
}

/** Used by the worker. Skips accounts that are no longer due. */
export function runScheduledSync(accountId: string) {
  return runSync(accountId, "SCHEDULED");
}

/** "Sync now": works with automatic sync off, but not too often. */
export async function syncAccount(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const { id } = connectionInputSchema.parse(raw);
    const connection = await prisma.platformConnection.findUnique({
      where: { socialAccountId: id },
      select: {
        socialAccount: {
          select: { syncLogs: { orderBy: { startedAt: "desc" }, take: 1 } },
        },
      },
    });
    if (!connection) throw new AppError("NOT_FOUND", "NOT_CONNECTED", 404);

    const [last] = connection.socialAccount.syncLogs;
    const elapsed = last ? Date.now() - last.startedAt.getTime() : Infinity;
    if (elapsed < SYNC_COOLDOWN_MS) {
      throw new AppError("CONFLICT", "TOO_SOON", 409);
    }
    if (
      last?.message === "RATE_LIMITED" &&
      elapsed < RATE_LIMIT_PAUSE_MINUTES * 60_000
    ) {
      throw new AppError("CONFLICT", "RATE_LIMITED", 409);
    }

    const failure = await runSync(id, "MANUAL");
    if (failure) {
      return {
        ok: false,
        error: {
          code: "CONFLICT",
          message: failure === "SKIPPED" ? "ALREADY_RUNNING" : failure,
        },
      };
    }
    return { ok: true, data: { id } };
  } catch (error) {
    return toActionError(error);
  }
}

/** Delete the tokens and go back to manual entry. Saved history is kept. */
export async function disconnectAccount(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const { id } = connectionInputSchema.parse(raw);
    const revoke = await prepareRevocation(id);
    await prisma.$transaction([
      prisma.platformConnection.deleteMany({ where: { socialAccountId: id } }),
      prisma.socialAccount.update({
        where: { id },
        data: { connectionStatus: "MANUAL", externalAccountId: null },
      }),
    ]);
    await revoke();
    return { ok: true, data: { id } };
  } catch (error) {
    return toActionError(error);
  }
}
