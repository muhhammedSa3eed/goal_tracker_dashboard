import { prisma } from "@/server/db/prisma";
import { calendarDateInTimezone } from "@/lib/goal-tracking";
import {
  OVERVIEW_LIST_LIMIT,
  summarizeAudience,
  summarizeGoals,
} from "@/lib/overview";
import { getGoals } from "@/server/services/goals";
import { getPlatformsWithAccounts } from "@/server/services/platforms";
import { getAppTimezone } from "@/server/services/settings";
import type { PlatformSlug } from "@/server/validators/social-account";

/**
 * Everything the overview shows, read from the database. A platform filter
 * keeps only that platform's accounts, goals, and achievements, so global goals
 * are left out, as on the Goals page.
 */
export async function getOverview(platformSlug: PlatformSlug | null) {
  const [allPlatforms, allGoals, timeZone, achievements] = await Promise.all([
    getPlatformsWithAccounts(),
    getGoals(),
    getAppTimezone(),
    // Read directly, so achievements of deleted goals are included.
    prisma.achievement.findMany({
      where: platformSlug ? { platform: { slug: platformSlug } } : {},
      orderBy: { unlockedAt: "desc" },
      take: OVERVIEW_LIST_LIMIT,
      select: {
        id: true,
        goalId: true,
        title: true,
        unlockedAt: true,
        durationDays: true,
        platform: { select: { slug: true } },
      },
    }),
  ]);

  const platforms = allPlatforms.filter(
    (platform) => !platformSlug || platform.slug === platformSlug
  );
  const goals = allGoals.filter(
    (goal) => !platformSlug || goal.platform?.slug === platformSlug
  );
  const today = calendarDateInTimezone(new Date(), timeZone);

  return {
    timeZone,
    accountsCount: platforms.reduce((sum, p) => sum + p.accounts.length, 0),
    audience: {
      ...summarizeAudience(platforms.flatMap((platform) => platform.accounts)),
      platforms: platforms.map((platform) => ({
        slug: platform.slug as PlatformSlug,
        ...summarizeAudience(platform.accounts),
      })),
    },
    goals: summarizeGoals(goals, today, timeZone),
    achievements,
  };
}
