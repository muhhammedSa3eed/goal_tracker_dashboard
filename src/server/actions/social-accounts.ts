"use server";

import { revalidateDashboard } from "@/server/actions/revalidate";
import { requireSession } from "@/server/actions/session";
import { refreshAutomaticGoals } from "@/server/services/goal-automation";
import * as platforms from "@/server/services/platforms";
import type { ActionResult } from "@/lib/errors";

type IdResult = ActionResult<{ id: string }>;

async function run(
  mutate: (input: unknown) => Promise<IdResult>,
  input: unknown
): Promise<IdResult> {
  await requireSession();
  const result = await mutate(input);
  if (result.ok) {
    // Any of these can change the follower totals that goals follow.
    await refreshAutomaticGoals();
    revalidateDashboard();
  }
  return result;
}

export async function createSocialAccountAction(input: unknown) {
  return run(platforms.createSocialAccount, input);
}

export async function updateSocialAccountAction(input: unknown) {
  return run(platforms.updateSocialAccount, input);
}

export async function deleteSocialAccountAction(input: unknown) {
  return run(platforms.deleteSocialAccount, input);
}

export async function deleteManualEntryAction(input: unknown) {
  return run(platforms.deleteManualEntry, input);
}

export async function recordCountsAction(input: unknown) {
  return run(platforms.recordCounts, input);
}

export async function setSocialAccountActiveAction(input: unknown) {
  return run(platforms.setSocialAccountActive, input);
}
