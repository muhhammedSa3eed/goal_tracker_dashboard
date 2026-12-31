"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/server/actions/session";
import {
  createSocialAccount,
  updateSocialAccount,
  deleteSocialAccount,
  setSocialAccountActive,
  recordFollowers,
} from "@/server/services/platforms";
import { PLATFORM_SLUGS } from "@/server/validators/social-account";
import type { ActionResult } from "@/lib/errors";

function revalidatePlatforms() {
  for (const locale of ["ar", "en"] as const) {
    revalidatePath(`/${locale}`);
    revalidatePath(`/${locale}/platforms`);
    for (const slug of PLATFORM_SLUGS) {
      revalidatePath(`/${locale}/platforms/${slug}`);
    }
  }
}

export async function createSocialAccountAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireSession();
  const result = await createSocialAccount(input);
  if (result.ok) revalidatePlatforms();
  return result;
}

export async function updateSocialAccountAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireSession();
  const result = await updateSocialAccount(input);
  if (result.ok) revalidatePlatforms();
  return result;
}

export async function deleteSocialAccountAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireSession();
  const result = await deleteSocialAccount(input);
  if (result.ok) revalidatePlatforms();
  return result;
}

export async function recordFollowersAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireSession();
  const result = await recordFollowers(input);
  if (result.ok) revalidatePlatforms();
  return result;
}

export async function setSocialAccountActiveAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireSession();
  const result = await setSocialAccountActive(input);
  if (result.ok) revalidatePlatforms();
  return result;
}
