import { prisma } from "@/server/db/prisma";
import {
  goalHistory,
  periodStart,
  platformHistory,
  type AnalyticsPeriod,
} from "@/lib/analytics";
import { calendarDateInTimezone, trackGoal } from "@/lib/goal-tracking";
import { isOpenState } from "@/lib/overview";
import { ensurePlatforms } from "@/server/services/platforms";
import { getAppTimezone } from "@/server/services/settings";
import {
  PLATFORM_SLUGS,
  type PlatformSlug,
} from "@/server/validators/social-account";

/**
 * Chart data for one period and platform, from saved history only. Accounts
 * with tracking paused are left out, so the latest totals match the overview.
 */
export async function getAnalytics(
  platformSlug: PlatformSlug | null,
  period: AnalyticsPeriod
) {
  await ensurePlatforms();
  const [accounts, goals, timeZone] = await Promise.all([
    prisma.socialAccount.findMany({
      where: {
        isActive: true,
        ...(platformSlug ? { platform: { slug: platformSlug } } : {}),
      },
      select: {
        platform: { select: { slug: true } },
        snapshots: {
          where: { OR: [{ followers: { not: null } }, { views: { not: null } }] },
          select: { followers: true, views: true, recordedAt: true },
        },
      },
    }),
    prisma.goal.findMany({
      where: platformSlug ? { platform: { slug: platformSlug } } : {},
      orderBy: { updatedAt: "desc" },
      include: {
        progressEntries: {
          select: { value: true, targetValue: true, recordedAt: true },
        },
      },
    }),
    getAppTimezone(),
  ]);

  const todayDate = calendarDateInTimezone(new Date(), timeZone);
  const today = todayDate.getTime();
  const start = periodStart(period, today);

  const platforms = PLATFORM_SLUGS.filter(
    (slug) => !platformSlug || slug === platformSlug
  ).map((slug) => {
    const own = accounts.filter((account) => account.platform.slug === slug);
    // Each metric is read on its own: an entry without views hides nothing.
    const history = (metric: "followers" | "views") =>
      platformHistory(
        own.map(({ snapshots }) =>
          snapshots.flatMap((snapshot) => {
            const value = snapshot[metric];
            return value === null
              ? []
              : { value, recordedAt: snapshot.recordedAt };
          })
        ),
        start,
        timeZone
      );
    return {
      slug,
      trackedAccounts: own.length,
      followers: history("followers"),
      views: history("views"),
    };
  });

  return {
    today,
    start,
    platforms,
    // Active goals first, each group most recently changed first.
    goals: goals
      .map((goal) => ({
        id: goal.id,
        title: goal.title,
        category: goal.category,
        isOpen: isOpenState(trackGoal(goal, todayDate, timeZone).state),
        points: goalHistory(goal.progressEntries, start, today, timeZone),
      }))
      .sort((a, b) => Number(b.isOpen) - Number(a.isOpen)),
  };
}
