"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import {
  createSocialAccount,
  updateSocialAccount,
  deleteSocialAccount,
  setSocialAccountActive,
} from "@/server/services/platforms";
import { PLATFORM_SLUGS } from "@/server/validators/social-account";
import type { ActionResult } from "@/lib/errors";

/**
 * Server Actions are directly reachable over POST, so each one validates the
 * Better Auth session on the server in addition to the proxy's page guard.
 */
async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
}

function revalidatePlatforms() {
  for (const locale of ["ar", "en"] as const) {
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

export async function setSocialAccountActiveAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireSession();
  const result = await setSocialAccountActive(input);
  if (result.ok) revalidatePlatforms();
  return result;
}
