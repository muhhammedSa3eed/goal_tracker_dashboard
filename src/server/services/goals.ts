import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { AppError, toActionError, type ActionResult } from "@/lib/errors";
import {
  calendarDateInTimezone,
  daysBetween,
  resolveStoredStatus,
} from "@/lib/goal-tracking";
import { ensurePlatforms, getAudienceTotals } from "@/server/services/platforms";
import { getAppTimezone } from "@/server/services/settings";
import {
  goalInputSchema,
  goalUpdateSchema,
  goalDeleteSchema,
  goalProgressSchema,
  milestoneInputSchema,
  milestoneUpdateSchema,
  milestoneDeleteSchema,
  type GoalInput,
} from "@/server/validators/goal";

type Tx = Prisma.TransactionClient;
type IdResult = ActionResult<{ id: string }>;

const goalSelect = {
  id: true,
  title: true,
  platformId: true,
  platform: { select: { slug: true, name: true } },
  category: true,
  targetValue: true,
  currentValue: true,
  unit: true,
  startDate: true,
  deadline: true,
  status: true,
  completedAt: true,
  autoUpdate: true,
  createdAt: true,
  milestones: {
    orderBy: [{ targetValue: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      targetValue: true,
      isReached: true,
      reachedAt: true,
    },
  },
  achievement: { select: { unlockedAt: true, durationDays: true } },
} satisfies Prisma.GoalSelect;

export type GoalWithTracking = Prisma.GoalGetPayload<{
  select: typeof goalSelect;
}>;

/** Read all stored goals (no demo/mock data). */
export async function getGoals(): Promise<GoalWithTracking[]> {
  await ensurePlatforms();
  return prisma.goal.findMany({
    orderBy: { createdAt: "desc" },
    select: goalSelect,
  });
}

async function resolvePlatformId(tx: Tx, slug: string | null) {
  if (!slug) return null;
  const platform = await tx.platform.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (!platform) throw new AppError("NOT_FOUND", "Unknown platform.", 404);
  return platform.id;
}

function unitForCategory(category: GoalInput["category"]): string {
  return category === "ENGAGEMENT" ? "percent" : "count";
}

/**
 * Apply the "Update automatically" switch to a goal being saved. An active goal
 * takes the saved follower total at once; without any count, and for paused or
 * completed goals, the entered value stays.
 */
async function applyAutoUpdate<T extends GoalInput>(input: T): Promise<T> {
  const autoUpdate = input.autoUpdate && input.category === "FOLLOWERS";
  if (!autoUpdate || input.status !== "ACTIVE") return { ...input, autoUpdate };
  const total = (await getAudienceTotals()).get(input.platformSlug) ?? null;
  return { ...input, autoUpdate, currentValue: total ?? input.currentValue };
}

function fieldError(field: string, message: string): ActionResult<never> {
  return {
    ok: false,
    error: {
      code: "VALIDATION_ERROR",
      message: "Invalid input provided.",
      fields: { [field]: [message] },
    },
  };
}

/** Load a goal and lock its row, so concurrent writes are applied in turn. */
async function lockGoal(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT "id" FROM "Goal" WHERE "id" = ${id} FOR UPDATE`;
  const goal = await tx.goal.findUnique({
    where: { id },
    include: { milestones: { select: { targetValue: true } } },
  });
  if (!goal) {
    throw new AppError("NOT_FOUND", "The requested record was not found.", 404);
  }
  return goal;
}

function resolveCompletedAt(
  status: string,
  previous: { status: string; completedAt: Date | null } | null,
  now: Date
) {
  if (status !== "COMPLETED") return null;
  return previous?.status === "COMPLETED" && previous.completedAt
    ? previous.completedAt
    : now;
}

/**
 * Bring milestones, the achievement, and the value history in line with a goal
 * that was just written. Runs in the same transaction as every goal write.
 */
async function syncTracking(tx: Tx, goalId: string, timeZone: string, now: Date) {
  const goal = await tx.goal.findUniqueOrThrow({ where: { id: goalId } });

  await tx.milestone.updateMany({
    where: { goalId, isReached: false, targetValue: { lte: goal.currentValue } },
    data: { isReached: true, reachedAt: now },
  });
  await tx.milestone.updateMany({
    where: { goalId, isReached: true, targetValue: { gt: goal.currentValue } },
    data: { isReached: false, reachedAt: null },
  });

  const lastEntry = await tx.goalProgressEntry.findFirst({
    where: { goalId },
    orderBy: { recordedAt: "desc" },
  });
  if (
    lastEntry?.value !== goal.currentValue ||
    lastEntry.targetValue !== goal.targetValue
  ) {
    await tx.goalProgressEntry.create({
      data: {
        goalId,
        value: goal.currentValue,
        targetValue: goal.targetValue,
        recordedAt: now,
      },
    });
  }

  if (goal.status === "COMPLETED" && goal.completedAt) {
    const completedOn = calendarDateInTimezone(goal.completedAt, timeZone);
    // The unique goalId keeps the first achievement: reopening and completing
    // a goal again never replaces it or adds another.
    await tx.achievement.createMany({
      data: [
        {
          goalId,
          platformId: goal.platformId,
          title: goal.title,
          unlockedAt: goal.completedAt,
          durationDays: Math.max(0, daysBetween(goal.startDate, completedOn)),
        },
      ],
      skipDuplicates: true,
    });
  }
}

export async function createGoal(raw: unknown): Promise<IdResult> {
  try {
    await ensurePlatforms();
    const input = await applyAutoUpdate(goalInputSchema.parse(raw));
    const timeZone = await getAppTimezone();
    const now = new Date();

    const created = await prisma.$transaction(async (tx) => {
      const status = resolveStoredStatus(input.status, input, null);
      const goal = await tx.goal.create({
        data: {
          title: input.title,
          platformId: await resolvePlatformId(tx, input.platformSlug),
          category: input.category,
          targetValue: input.targetValue,
          currentValue: input.currentValue,
          autoUpdate: input.autoUpdate,
          unit: unitForCategory(input.category),
          startDate: input.startDate,
          deadline: input.deadline,
          status,
          completedAt: resolveCompletedAt(status, null, now),
        },
        select: { id: true },
      });
      await syncTracking(tx, goal.id, timeZone, now);
      return goal;
    });
    return { ok: true, data: created };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateGoal(raw: unknown): Promise<IdResult> {
  try {
    const input = await applyAutoUpdate(goalUpdateSchema.parse(raw));
    const timeZone = await getAppTimezone();
    const now = new Date();

    return await prisma.$transaction(async (tx): Promise<IdResult> => {
      const previous = await lockGoal(tx, input.id);
      if (previous.milestones.some((m) => m.targetValue >= input.targetValue)) {
        return fieldError("targetValue", "BELOW_MILESTONE");
      }

      const status = resolveStoredStatus(input.status, input, previous);
      await tx.goal.update({
        where: { id: input.id },
        data: {
          title: input.title,
          platformId: await resolvePlatformId(tx, input.platformSlug),
          category: input.category,
          targetValue: input.targetValue,
          currentValue: input.currentValue,
          autoUpdate: input.autoUpdate,
          unit: unitForCategory(input.category),
          startDate: input.startDate,
          deadline: input.deadline,
          status,
          completedAt: resolveCompletedAt(status, previous, now),
        },
      });
      await syncTracking(tx, input.id, timeZone, now);
      return { ok: true, data: { id: input.id } };
    });
  } catch (error) {
    return toActionError(error);
  }
}

type LockedGoal = Awaited<ReturnType<typeof lockGoal>>;

/** An active goal whose value comes from the saved follower counts. */
function followsAudience(goal: LockedGoal) {
  return (
    goal.autoUpdate &&
    goal.category === "FOLLOWERS" &&
    (goal.status === "ACTIVE" || goal.status === "MISSED")
  );
}

async function writeValue(
  tx: Tx,
  previous: LockedGoal,
  currentValue: number,
  timeZone: string,
  now: Date
) {
  const status = resolveStoredStatus(
    previous.status === "MISSED" ? "ACTIVE" : previous.status,
    { currentValue, targetValue: previous.targetValue },
    previous
  );
  await tx.goal.update({
    where: { id: previous.id },
    data: {
      currentValue,
      status,
      completedAt: resolveCompletedAt(status, previous, now),
    },
  });
  await syncTracking(tx, previous.id, timeZone, now);
}

/**
 * Set an automatic goal to a new follower total. Goals stop following once
 * completed or paused, so losing a follower never reopens a finished goal.
 */
export async function followAudience(id: string, total: number) {
  const timeZone = await getAppTimezone();
  await prisma.$transaction(async (tx) => {
    const previous = await lockGoal(tx, id);
    if (!followsAudience(previous) || previous.currentValue === total) return;
    await writeValue(tx, previous, total, timeZone, new Date());
  });
}

/** Update only the current value, applying the same completion rules. */
export async function updateGoalProgress(raw: unknown): Promise<IdResult> {
  try {
    const input = goalProgressSchema.parse(raw);
    const timeZone = await getAppTimezone();
    const now = new Date();

    return await prisma.$transaction(async (tx): Promise<IdResult> => {
      const previous = await lockGoal(tx, input.id);
      if (previous.category === "ENGAGEMENT" && input.currentValue > 100) {
        return fieldError("currentValue", "ENGAGEMENT_RANGE");
      }
      if (followsAudience(previous)) {
        return fieldError("currentValue", "AUTOMATIC");
      }
      await writeValue(tx, previous, input.currentValue, timeZone, now);
      return { ok: true, data: { id: input.id } };
    });
  } catch (error) {
    return toActionError(error);
  }
}

/** Deletes the goal and its milestones; its achievement is kept. */
export async function deleteGoal(raw: unknown): Promise<IdResult> {
  try {
    const { id } = goalDeleteSchema.parse(raw);
    const deleted = await prisma.goal.delete({
      where: { id },
      select: { id: true },
    });
    return { ok: true, data: deleted };
  } catch (error) {
    return toActionError(error);
  }
}

export async function createMilestone(raw: unknown): Promise<IdResult> {
  try {
    const input = milestoneInputSchema.parse(raw);
    return await prisma.$transaction(async (tx): Promise<IdResult> => {
      const goal = await lockGoal(tx, input.goalId);
      if (input.targetValue >= goal.targetValue) {
        return fieldError("targetValue", "NOT_BELOW_GOAL");
      }
      const isReached = goal.currentValue >= input.targetValue;
      const milestone = await tx.milestone.create({
        data: {
          goalId: goal.id,
          title: input.title,
          targetValue: input.targetValue,
          isReached,
          reachedAt: isReached ? new Date() : null,
        },
        select: { id: true },
      });
      return { ok: true, data: milestone };
    });
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateMilestone(raw: unknown): Promise<IdResult> {
  try {
    const input = milestoneUpdateSchema.parse(raw);
    return await prisma.$transaction(async (tx): Promise<IdResult> => {
      const { goalId } = await tx.milestone.findUniqueOrThrow({
        where: { id: input.id },
        select: { goalId: true },
      });
      const goal = await lockGoal(tx, goalId);
      if (input.targetValue >= goal.targetValue) {
        return fieldError("targetValue", "NOT_BELOW_GOAL");
      }
      // Read after the lock so a concurrent value update is not overwritten.
      const previous = await tx.milestone.findUniqueOrThrow({
        where: { id: input.id },
        select: { reachedAt: true },
      });
      const isReached = goal.currentValue >= input.targetValue;
      await tx.milestone.update({
        where: { id: input.id },
        data: {
          title: input.title,
          targetValue: input.targetValue,
          isReached,
          reachedAt: isReached ? (previous.reachedAt ?? new Date()) : null,
        },
      });
      return { ok: true, data: { id: input.id } };
    });
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteMilestone(raw: unknown): Promise<IdResult> {
  try {
    const { id } = milestoneDeleteSchema.parse(raw);
    const deleted = await prisma.milestone.delete({
      where: { id },
      select: { id: true },
    });
    return { ok: true, data: deleted };
  } catch (error) {
    return toActionError(error);
  }
}
