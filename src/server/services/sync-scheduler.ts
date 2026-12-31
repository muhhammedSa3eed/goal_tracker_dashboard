import { prisma } from "@/server/db/prisma";
import { RATE_LIMIT_PAUSE_MINUTES } from "@/lib/sync-schedule";
import { runScheduledSync } from "@/server/services/connections";
import { getSettings } from "@/server/services/settings";

/** The worker's side of automatic sync. */

export type SyncRunSummary = {
  synced: number;
  /** Failure categories and how often each occurred. */
  failures: Record<string, number>;
};

export async function recordWorkerCheck(now = new Date()) {
  await prisma.workerStatus.upsert({
    where: { id: "default" },
    create: { lastSeenAt: now },
    update: { lastSeenAt: now },
  });
}

export async function getWorkerLastSeen(): Promise<Date | null> {
  const status = await prisma.workerStatus.findUnique({
    where: { id: "default" },
  });
  return status?.lastSeenAt ?? null;
}

/**
 * Sync every account whose time has come. Platforms run side by side, and the
 * accounts of one platform one after another. `shouldStop` is checked between
 * accounts, so the worker can shut down without interrupting a sync.
 */
export async function runDueSyncs(
  shouldStop: () => boolean = () => false
): Promise<SyncRunSummary> {
  const summary: SyncRunSummary = { synced: 0, failures: {} };
  const { autoSyncEnabled, syncPlatforms } = await getSettings();
  if (!autoSyncEnabled) return summary;

  const due = await prisma.platformConnection.findMany({
    where: {
      nextSyncAt: { lte: new Date() },
      socialAccount: {
        isActive: true,
        connectionStatus: "CONNECTED",
        platform: { slug: { in: syncPlatforms } },
      },
    },
    orderBy: { nextSyncAt: "asc" },
    select: {
      socialAccountId: true,
      socialAccount: { select: { platformId: true } },
    },
  });
  const byPlatform = Map.groupBy(due, (item) => item.socialAccount.platformId);

  await Promise.all(
    [...byPlatform].map(async ([platformId, items]) => {
      for (const { socialAccountId } of items) {
        if (shouldStop()) return;
        let failure: string | null;
        try {
          failure = await runScheduledSync(socialAccountId);
        } catch (error) {
          // One account's problem must not keep the others from syncing.
          failure = error instanceof Error ? error.name : "Unknown error";
        }
        if (failure === "SKIPPED") continue;
        if (failure === null) {
          summary.synced += 1;
          continue;
        }
        summary.failures[failure] = (summary.failures[failure] ?? 0) + 1;
        if (failure === "RATE_LIMITED") {
          await pausePlatform(platformId);
          return;
        }
      }
    })
  );
  return summary;
}

/** Quotas can be shared by all accounts, so the rest of the platform waits. */
async function pausePlatform(platformId: string) {
  const until = new Date(Date.now() + RATE_LIMIT_PAUSE_MINUTES * 60_000);
  await prisma.platformConnection.updateMany({
    where: { nextSyncAt: { lt: until }, socialAccount: { platformId } },
    data: { nextSyncAt: until },
  });
}
