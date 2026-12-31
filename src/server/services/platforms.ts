import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { AppError, toActionError, type ActionResult } from "@/lib/errors";
import {
  PLATFORM_SLUGS,
  normalizeProfileUrl,
  socialAccountInputSchema,
  socialAccountUpdateSchema,
  socialAccountDeleteSchema,
  socialAccountActiveSchema,
  type SocialAccountInput,
  type SocialAccountUpdate,
  type SocialAccountActive,
} from "@/server/validators/social-account";

/** The three supported platforms, in display order. */
export const SUPPORTED_PLATFORMS = [
  { slug: "youtube", name: "YouTube" },
  { slug: "instagram", name: "Instagram" },
  { slug: "tiktok", name: "TikTok" },
] as const;

export type PlatformWithAccounts = {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
  accounts: {
    id: string;
    displayName: string;
    handle: string;
    url: string;
    connectionStatus: string;
    isActive: boolean;
    lastSyncedAt: Date | null;
    createdAt: Date;
  }[];
};

/**
 * Ensure the three fixed platform rows exist. Safe to call on every read:
 * `update: {}` never overwrites existing rows.
 */
export async function ensurePlatforms() {
  await Promise.all(
    SUPPORTED_PLATFORMS.map((platform) =>
      prisma.platform.upsert({
        where: { slug: platform.slug },
        create: { slug: platform.slug, name: platform.name },
        update: {},
      })
    )
  );
}

/** Read the three platforms with their accounts (no demo/mock data). */
export async function getPlatformsWithAccounts(): Promise<PlatformWithAccounts[]> {
  await ensurePlatforms();
  const platforms = await prisma.platform.findMany({
    where: { slug: { in: [...PLATFORM_SLUGS] } },
    include: {
      accounts: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          displayName: true,
          handle: true,
          url: true,
          connectionStatus: true,
          isActive: true,
          lastSyncedAt: true,
          createdAt: true,
        },
      },
    },
  });

  const order = new Map<string, number>(PLATFORM_SLUGS.map((slug, i) => [slug, i]));
  return platforms.sort(
    (a, b) => (order.get(a.slug) ?? 99) - (order.get(b.slug) ?? 99)
  );
}

/**
 * Duplicate rule: one account per (platform, normalized handle), enforced by
 * the database unique constraint, and one account per (platform, profile URL).
 */
async function assertUniqueProfileUrl(
  platformId: string,
  url: string,
  excludeAccountId?: string
) {
  const candidate = normalizeProfileUrl(url);
  const existing = await prisma.socialAccount.findMany({
    where: { platformId, ...(excludeAccountId ? { id: { not: excludeAccountId } } : {}) },
    select: { id: true, url: true },
  });

  if (existing.some((account) => normalizeProfileUrl(account.url) === candidate)) {
    throw new AppError("CONFLICT", "DUPLICATE_URL", 409);
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export async function createSocialAccount(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const input: SocialAccountInput = socialAccountInputSchema.parse(raw);
    await ensurePlatforms();
    const platform = await prisma.platform.findUnique({
      where: { slug: input.platformSlug },
      select: { id: true },
    });
    if (!platform) throw new AppError("NOT_FOUND", "Unknown platform.", 404);

    await assertUniqueProfileUrl(platform.id, input.url);

    const created = await prisma.socialAccount.create({
      data: {
        platformId: platform.id,
        displayName: input.displayName,
        handle: input.handle,
        url: input.url,
        // No OAuth/API connection exists in Phase 04; this is a manually
        // registered account, never shown as API-connected.
        connectionStatus: "MANUAL",
      },
      select: { id: true },
    });
    return { ok: true, data: created };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        ok: false,
        error: { code: "CONFLICT", message: "DUPLICATE_HANDLE" },
      };
    }
    return toActionError(error);
  }
}

export async function updateSocialAccount(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const input: SocialAccountUpdate = socialAccountUpdateSchema.parse(raw);
    const current = await prisma.socialAccount.findUnique({
      where: { id: input.id },
      select: { platformId: true },
    });
    if (!current) {
      throw new AppError("NOT_FOUND", "The requested record was not found.", 404);
    }

    await assertUniqueProfileUrl(current.platformId, input.url, input.id);

    const updated = await prisma.socialAccount.update({
      where: { id: input.id },
      data: {
        displayName: input.displayName,
        handle: input.handle,
        url: input.url,
      },
      select: { id: true },
    });
    return { ok: true, data: updated };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        ok: false,
        error: { code: "CONFLICT", message: "DUPLICATE_HANDLE" },
      };
    }
    return toActionError(error);
  }
}

export async function deleteSocialAccount(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const { id } = socialAccountDeleteSchema.parse(raw);
    const deleted = await prisma.socialAccount.delete({
      where: { id },
      select: { id: true },
    });
    return { ok: true, data: deleted };
  } catch (error) {
    return toActionError(error);
  }
}

export async function setSocialAccountActive(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const input: SocialAccountActive = socialAccountActiveSchema.parse(raw);
    const updated = await prisma.socialAccount.update({
      where: { id: input.id },
      data: { isActive: input.isActive },
      select: { id: true },
    });
    return { ok: true, data: updated };
  } catch (error) {
    return toActionError(error);
  }
}
