import { Prisma, type SyncTrigger } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { AppError, toActionError, type ActionResult } from "@/lib/errors";
import { summarizeAudience } from "@/lib/overview";
import { SYNCED_COUNTS } from "@/lib/platform-metrics";
import { prepareRevocation } from "@/server/services/connection-tokens";
import {
  PLATFORM_SLUGS,
  normalizeProfileUrl,
  socialAccountInputSchema,
  socialAccountUpdateSchema,
  socialAccountDeleteSchema,
  socialAccountActiveSchema,
  countsInputSchema,
  manualEntryDeleteSchema,
  type PlatformSlug,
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

/** How many sync attempts are shown per account. */
const RECENT_SYNCS = 10;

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
    /** The newest stored count, or null when none was ever recorded. */
    latestFollowers: { followers: number; recordedAt: Date } | null;
    /** Why the last sync failed, or null if it succeeded or never ran. */
    lastSyncError: string | null;
    /** Null when the account is not connected. */
    nextSyncAt: Date | null;
    /** The latest attempts, newest first. */
    syncLogs: {
      id: string;
      status: string;
      trigger: SyncTrigger;
      message: string | null;
      startedAt: Date;
    }[];
  }[];
};

/**
 * Ensure the three fixed platform rows exist. Safe to call on every read, also
 * concurrently: existing rows are skipped, never overwritten.
 */
export async function ensurePlatforms() {
  await prisma.platform.createMany({
    data: SUPPORTED_PLATFORMS.map(({ slug, name }) => ({ slug, name })),
    skipDuplicates: true,
  });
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
          snapshots: {
            where: { followers: { not: null } },
            orderBy: [{ recordedAt: "desc" }, { createdAt: "desc" }],
            take: 1,
            select: { followers: true, recordedAt: true },
          },
          syncLogs: {
            orderBy: { startedAt: "desc" },
            take: RECENT_SYNCS,
            select: {
              id: true,
              status: true,
              trigger: true,
              message: true,
              startedAt: true,
            },
          },
          connection: { select: { nextSyncAt: true } },
        },
      },
    },
  });

  const order = new Map<string, number>(PLATFORM_SLUGS.map((slug, i) => [slug, i]));
  return platforms
    .map((platform) => ({
      ...platform,
      accounts: platform.accounts.map(({ snapshots: [latest], connection, ...account }) => ({
        ...account,
        lastSyncError:
          account.syncLogs[0]?.status === "FAILED"
            ? account.syncLogs[0].message
            : null,
        nextSyncAt: connection?.nextSyncAt ?? null,
        latestFollowers:
          latest && latest.followers !== null
            ? { followers: latest.followers, recordedAt: latest.recordedAt }
            : null,
      })),
    }))
    .sort((a, b) => (order.get(a.slug) ?? 99) - (order.get(b.slug) ?? 99));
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
    const revoke = await prepareRevocation(id);
    // Connection first, the same order a sync saves in, so they cannot deadlock.
    const [, deleted] = await prisma.$transaction([
      prisma.platformConnection.deleteMany({ where: { socialAccountId: id } }),
      prisma.socialAccount.delete({ where: { id }, select: { id: true } }),
    ]);
    await revoke();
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

/**
 * The overview's follower totals: one per platform, and `null` for all of them.
 * A total is null when no tracked account has a count.
 */
export async function getAudienceTotals() {
  const platforms = await getPlatformsWithAccounts();
  return new Map<string | null, number | null>([
    [null, summarizeAudience(platforms.flatMap((p) => p.accounts)).total],
    ...platforms.map(
      (p) => [p.slug, summarizeAudience(p.accounts).total] as const
    ),
  ]);
}

const MANUAL_ENTRY = { path: ["source"], equals: "manual" };
const MANUAL_ENTRIES_LIMIT = 50;

/** The newest hand-entered counts of every account, by account id. */
export async function getManualEntries() {
  const accounts = await prisma.socialAccount.findMany({
    select: {
      id: true,
      snapshots: {
        where: { rawPayload: MANUAL_ENTRY },
        orderBy: { recordedAt: "desc" },
        take: MANUAL_ENTRIES_LIMIT,
        select: { id: true, followers: true, views: true, recordedAt: true },
      },
    },
  });
  return new Map(accounts.map((account) => [account.id, account.snapshots]));
}

/**
 * Record manually entered counts. Always adds a dated snapshot and never
 * overwrites one, and does not touch sync status: nothing was synced.
 */
export async function recordCounts(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const input = countsInputSchema.parse(raw);
    const account = await prisma.socialAccount.findUnique({
      where: { id: input.accountId },
      select: { id: true, connectionStatus: true, platform: true },
    });
    if (!account) {
      throw new AppError("NOT_FOUND", "The requested record was not found.", 404);
    }
    if (account.connectionStatus === "CONNECTED") {
      // Mixing typed and synced numbers would show changes that never happened.
      const synced = SYNCED_COUNTS[account.platform.slug as PlatformSlug].filter(
        (metric) => input[metric] !== null
      );
      if (synced.length > 0) {
        return {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid input provided.",
            fields: Object.fromEntries(synced.map((m) => [m, ["SYNCED"]])),
          },
        };
      }
    }
    const snapshot = await prisma.metricSnapshot.create({
      data: {
        socialAccountId: account.id,
        followers: input.followers,
        views: input.views,
        rawPayload: { source: "manual" },
      },
      select: { id: true },
    });
    return { ok: true, data: snapshot };
  } catch (error) {
    return toActionError(error);
  }
}

/** Delete a hand-entered count. Synced history can never be deleted here. */
export async function deleteManualEntry(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const { id } = manualEntryDeleteSchema.parse(raw);
    const { count } = await prisma.metricSnapshot.deleteMany({
      where: { id, rawPayload: MANUAL_ENTRY },
    });
    if (count === 0) {
      throw new AppError("NOT_FOUND", "The requested record was not found.", 404);
    }
    return { ok: true, data: { id } };
  } catch (error) {
    return toActionError(error);
  }
}
