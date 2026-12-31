import type { ProviderErrorKind } from "@/server/integrations/provider";

/** Sync timing rules (Phase 10). Pure functions: "now" is always passed in. */

const MINUTE_MS = 60_000;

export const MIN_SYNC_INTERVAL_MINUTES = 60;
export const DEFAULT_SYNC_INTERVAL_MINUTES = 360;
/** Waits before retrying a temporary failure; afterwards the normal schedule. */
export const RETRY_DELAYS_MINUTES = [5, 15, 60] as const;
/** How long a rate-limited platform is left alone. */
export const RATE_LIMIT_PAUSE_MINUTES = 60;
/**
 * How long one sync may hold an account. Well above its worst case of two
 * 10-second requests, so it only runs out if the process died.
 */
export const SYNC_LEASE_MS = 2 * MINUTE_MS;
/** The worker counts as stopped after missing a few of its checks. */
export const WORKER_CHECK_MS = MINUTE_MS;
export const WORKER_SILENT_AFTER_MS = 3 * MINUTE_MS;

const after = (now: Date, minutes: number) =>
  new Date(now.getTime() + minutes * MINUTE_MS);

export function normalizeInterval(minutes: number) {
  return Math.max(MIN_SYNC_INTERVAL_MINUTES, minutes);
}

export type SyncPlan = { nextSyncAt: Date; failedAttempts: number };

/** Measured from now, so time spent switched off is caught up only once. */
export function planAfterSuccess(now: Date, intervalMinutes: number): SyncPlan {
  return {
    nextSyncAt: after(now, normalizeInterval(intervalMinutes)),
    failedAttempts: 0,
  };
}

export function planAfterFailure(
  kind: ProviderErrorKind,
  failedAttempts: number,
  now: Date,
  intervalMinutes: number,
  /** 0 turns automatic retries off. */
  maxRetries: number
): SyncPlan {
  const interval = normalizeInterval(intervalMinutes);
  const retries = Math.min(maxRetries, RETRY_DELAYS_MINUTES.length);
  if (kind === "TEMPORARY" && failedAttempts < retries) {
    return {
      nextSyncAt: after(
        now,
        Math.min(RETRY_DELAYS_MINUTES[failedAttempts], interval)
      ),
      failedAttempts: failedAttempts + 1,
    };
  }
  // Retrying soon would not help: limits need time, and setup needs the owner.
  return { nextSyncAt: after(now, interval), failedAttempts: 0 };
}

export function isWorkerRunning(lastSeenAt: Date | null, now: Date) {
  return (
    lastSeenAt !== null &&
    now.getTime() - lastSeenAt.getTime() < WORKER_SILENT_AFTER_MS
  );
}
