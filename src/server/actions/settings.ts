"use server";

import type { ActionResult } from "@/lib/errors";
import { revalidateDashboard } from "@/server/actions/revalidate";
import { requireSession } from "@/server/actions/session";
import * as settings from "@/server/services/settings";

async function run(
  save: (input: unknown) => Promise<ActionResult<null>>,
  input: unknown
) {
  await requireSession();
  const result = await save(input);
  if (result.ok) revalidateDashboard();
  return result;
}

export async function saveAutomationSettingsAction(input: unknown) {
  return run(settings.saveAutomationSettings, input);
}

export async function savePreferenceSettingsAction(input: unknown) {
  return run(settings.savePreferenceSettings, input);
}

export async function saveStorageSettingsAction(input: unknown) {
  return run(settings.saveStorageSettings, input);
}
