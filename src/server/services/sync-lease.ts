import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { SYNC_LEASE_MS, type SyncPlan } from "@/lib/sync-schedule";
import { prisma } from "@/server/db/prisma";

/**
 * One sync at a time per account, across the app and any number of workers. A
 * sync takes a lease with a single conditional update and can only save while
 * it still holds it, so results never land on an account that was disconnected,
 * connected again, or taken over meanwhile.
 */
export class LeaseLostError extends Error {
  constructor() {
    super("The sync lease is no longer held.");
    this.name = "LeaseLostError";
  }
}

/** The lease id, or null if another sync holds it or it is not due. */
export async function takeLease(
  accountId: string,
  /** For scheduled syncs: the account must be due, on one of these platforms. */
  scheduled: { platforms: string[] } | null
): Promise<string | null> {
  const now = new Date();
  const leaseId = randomUUID();
  const { count } = await prisma.platformConnection.updateMany({
    where: {
      socialAccountId: accountId,
      OR: [{ syncLeaseUntil: null }, { syncLeaseUntil: { lt: now } }],
      ...(scheduled
        ? {
            nextSyncAt: { lte: now },
            socialAccount: {
              isActive: true,
              connectionStatus: "CONNECTED",
              platform: { slug: { in: scheduled.platforms } },
            },
          }
        : {}),
    },
    data: {
      syncLeaseId: leaseId,
      syncLeaseUntil: new Date(now.getTime() + SYNC_LEASE_MS),
    },
  });
  return count === 1 ? leaseId : null;
}

/** Update the connection only if the lease is still held; throws otherwise. */
export async function updateWithLease(
  db: Prisma.TransactionClient,
  accountId: string,
  leaseId: string,
  data: Prisma.PlatformConnectionUpdateManyMutationInput
) {
  const { count } = await db.platformConnection.updateMany({
    where: { socialAccountId: accountId, syncLeaseId: leaseId },
    data,
  });
  if (count !== 1) throw new LeaseLostError();
}

/** Save the next sync time and give the lease back. Run first in the final
 * transaction: it locks the row, so a disconnect waits for the outcome. */
export function finishLease(
  tx: Prisma.TransactionClient,
  accountId: string,
  leaseId: string,
  plan: Partial<SyncPlan>
) {
  return updateWithLease(tx, accountId, leaseId, {
    ...plan,
    syncLeaseId: null,
    syncLeaseUntil: null,
  });
}
