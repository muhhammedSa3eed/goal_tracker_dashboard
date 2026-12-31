-- Phase 06: store how long a goal took, and allow at most one achievement per goal.
ALTER TABLE "Achievement" ADD COLUMN "durationDays" INTEGER;

DROP INDEX "Achievement_goalId_idx";
CREATE UNIQUE INDEX "Achievement_goalId_key" ON "Achievement"("goalId");
