"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/server/actions/session";
import * as goals from "@/server/services/goals";
import type { ActionResult } from "@/lib/errors";

type IdResult = ActionResult<{ id: string }>;

async function run(
  mutate: (input: unknown) => Promise<IdResult>,
  input: unknown
): Promise<IdResult> {
  await requireSession();
  const result = await mutate(input);
  if (result.ok) {
    for (const locale of ["ar", "en"] as const) {
      revalidatePath(`/${locale}/goals`);
      revalidatePath(`/${locale}`);
      revalidatePath(`/${locale}/analytics`);
    }
  }
  return result;
}

export async function createGoalAction(input: unknown) {
  return run(goals.createGoal, input);
}

export async function updateGoalAction(input: unknown) {
  return run(goals.updateGoal, input);
}

export async function updateGoalProgressAction(input: unknown) {
  return run(goals.updateGoalProgress, input);
}

export async function deleteGoalAction(input: unknown) {
  return run(goals.deleteGoal, input);
}

export async function createMilestoneAction(input: unknown) {
  return run(goals.createMilestone, input);
}

export async function updateMilestoneAction(input: unknown) {
  return run(goals.updateMilestone, input);
}

export async function deleteMilestoneAction(input: unknown) {
  return run(goals.deleteMilestone, input);
}
