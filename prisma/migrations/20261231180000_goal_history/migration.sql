-- Phase 08: dated history of goal values, for the progress chart.
CREATE TABLE "GoalProgressEntry" (
    "id" TEXT NOT NULL,
    "goalId" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "targetValue" DOUBLE PRECISION NOT NULL,
    "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GoalProgressEntry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "GoalProgressEntry_goalId_recordedAt_idx" ON "GoalProgressEntry"("goalId", "recordedAt");

ALTER TABLE "GoalProgressEntry" ADD CONSTRAINT "GoalProgressEntry_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "Goal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Existing goals start their history from the value they have now; earlier
-- values were never stored.
INSERT INTO "GoalProgressEntry" ("id", "goalId", "value", "targetValue")
SELECT gen_random_uuid()::text, "id", "currentValue", "targetValue" FROM "Goal";
