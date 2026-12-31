-- Phase 10: when each connected account syncs next, a lease that keeps two
-- syncs of one account from overlapping, and a sign of life from the worker.
CREATE TYPE "SyncTrigger" AS ENUM ('CONNECT', 'MANUAL', 'SCHEDULED');

ALTER TABLE "SyncLog" ADD COLUMN "trigger" "SyncTrigger" NOT NULL DEFAULT 'MANUAL';

ALTER TABLE "PlatformConnection"
    ADD COLUMN "nextSyncAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN "failedAttempts" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "syncLeaseId" TEXT,
    ADD COLUMN "syncLeaseUntil" TIMESTAMPTZ(3);

-- Accounts connected before this phase continue from their last sync.
UPDATE "PlatformConnection" AS c
SET "nextSyncAt" = a."lastSyncedAt" + INTERVAL '6 hours'
FROM "SocialAccount" AS a
WHERE a."id" = c."socialAccountId" AND a."lastSyncedAt" IS NOT NULL;

CREATE INDEX "PlatformConnection_nextSyncAt_idx" ON "PlatformConnection"("nextSyncAt");

CREATE TABLE "WorkerStatus" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "WorkerStatus_pkey" PRIMARY KEY ("id")
);

-- Automatic sync is on by default, every 6 hours, while the worker runs.
ALTER TABLE "AppSettings" ALTER COLUMN "autoSyncEnabled" SET DEFAULT true;
ALTER TABLE "AppSettings" ALTER COLUMN "syncIntervalMinutes" SET DEFAULT 360;
