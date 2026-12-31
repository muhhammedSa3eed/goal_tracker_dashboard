-- Phase 11: the remaining settings. Defaults keep the behavior unchanged.
ALTER TABLE "AppSettings"
    ADD COLUMN "syncPlatforms" TEXT[] NOT NULL DEFAULT ARRAY['youtube', 'instagram']::TEXT[],
    ADD COLUMN "autoRetryEnabled" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "retryAttempts" INTEGER NOT NULL DEFAULT 3,
    ADD COLUMN "defaultPlatform" TEXT,
    ADD COLUMN "defaultPeriod" TEXT NOT NULL DEFAULT '30',
    ADD COLUMN "dateFormat" TEXT NOT NULL DEFAULT 'MEDIUM',
    ADD COLUMN "thinAfterDays" INTEGER;
