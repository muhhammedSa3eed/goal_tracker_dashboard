import { prisma } from "@/server/db/prisma";
import { AppError, toActionError, type ActionResult } from "@/lib/errors";
import { ensurePlatforms } from "@/server/services/platforms";
import {
  goalInputSchema,
  goalUpdateSchema,
  goalDeleteSchema,
  type GoalInput,
  type GoalUpdate,
} from "@/server/validators/goal";

export type GoalWithPlatform = {
  id: string;
  title: string;
  platformId: string | null;
  platform: { slug: string; name: string } | null;
  category: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  startDate: Date;
  deadline: Date;
  status: string;
  completedAt: Date | null;
  createdAt: Date;
};

/** Read all stored goals (no demo/mock data). */
export async function getGoals(): Promise<GoalWithPlatform[]> {
  await ensurePlatforms();
  return prisma.goal.findMany({
    orderBy: { createdAt: "desc" },
    select: {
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
      createdAt: true,
    },
  });
}

async function resolvePlatformId(slug: string | null): Promise<string | null> {
  if (!slug) return null;
  const platform = await prisma.platform.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (!platform) throw new AppError("NOT_FOUND", "Unknown platform.", 404);
  return platform.id;
}

function unitForCategory(category: GoalInput["category"]): string {
  return category === "ENGAGEMENT" ? "percent" : "count";
}

export async function createGoal(raw: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const input: GoalInput = goalInputSchema.parse(raw);
    await ensurePlatforms();
    const platformId = await resolvePlatformId(input.platformSlug);

    const created = await prisma.goal.create({
      data: {
        title: input.title,
        platformId,
        category: input.category,
        targetValue: input.targetValue,
        currentValue: input.currentValue,
        unit: unitForCategory(input.category),
        startDate: input.startDate,
        deadline: input.deadline,
        status: input.status,
        completedAt: input.status === "COMPLETED" ? new Date() : null,
      },
      select: { id: true },
    });
    return { ok: true, data: created };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateGoal(raw: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const input: GoalUpdate = goalUpdateSchema.parse(raw);
    const current = await prisma.goal.findUnique({
      where: { id: input.id },
      select: { status: true, completedAt: true },
    });
    if (!current) {
      throw new AppError("NOT_FOUND", "The requested record was not found.", 404);
    }

    const platformId = await resolvePlatformId(input.platformSlug);
    const completedAt =
      input.status === "COMPLETED"
        ? current.status === "COMPLETED" && current.completedAt
          ? current.completedAt
          : new Date()
        : null;

    const updated = await prisma.goal.update({
      where: { id: input.id },
      data: {
        title: input.title,
        platformId,
        category: input.category,
        targetValue: input.targetValue,
        currentValue: input.currentValue,
        unit: unitForCategory(input.category),
        startDate: input.startDate,
        deadline: input.deadline,
        status: input.status,
        completedAt,
      },
      select: { id: true },
    });
    return { ok: true, data: updated };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteGoal(raw: unknown): Promise<ActionResult<{ id: string }>> {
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
