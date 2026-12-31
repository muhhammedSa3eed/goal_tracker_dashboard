"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/server/actions/session";
import { createGoal, updateGoal, deleteGoal } from "@/server/services/goals";
import type { ActionResult } from "@/lib/errors";

function revalidateGoals() {
  for (const locale of ["ar", "en"] as const) {
    revalidatePath(`/${locale}/goals`);
  }
}

export async function createGoalAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireSession();
  const result = await createGoal(input);
  if (result.ok) revalidateGoals();
  return result;
}

export async function updateGoalAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireSession();
  const result = await updateGoal(input);
  if (result.ok) revalidateGoals();
  return result;
}

export async function deleteGoalAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireSession();
  const result = await deleteGoal(input);
  if (result.ok) revalidateGoals();
  return result;
}
