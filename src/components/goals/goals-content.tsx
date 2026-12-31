import { connection } from "next/server";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  GoalsManager,
  type GoalFilters,
  type SerializedGoal,
} from "@/components/goals/goals-manager";
import { getGoals } from "@/server/services/goals";
import { getAudienceTotals } from "@/server/services/platforms";
import { getAppTimezone } from "@/server/services/settings";
import {
  calendarDateInTimezone,
  trackGoal,
  GOAL_TRACKING_STATES,
  type GoalTracking,
} from "@/lib/goal-tracking";
import { formatCalendarDate, formatInTimezone } from "@/lib/dates";
import { createFormatters } from "@/lib/format";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";
import {
  GOAL_CATEGORIES,
  type GoalCategory,
  type GoalStatus,
} from "@/server/validators/goal";
import { PLATFORM_SLUGS, type PlatformSlug } from "@/server/validators/social-account";

type SearchParams = Record<string, string | string[] | undefined>;

/** Starting filters from the URL; unknown values fall back to "all". */
function filtersFromParams(params: SearchParams): GoalFilters {
  const pick = <T extends string>(value: unknown, allowed: readonly T[]) =>
    allowed.find((option) => option === value) ?? "ALL";
  return {
    platform: pick(params.platform, ["GLOBAL", ...PLATFORM_SLUGS]),
    status: pick(params.status, ["OPEN", ...GOAL_TRACKING_STATES]),
    category: pick(params.category, GOAL_CATEGORIES),
  };
}

/** Day-count labels for a goal; completed goals show their dates instead. */
function timelineLabels(
  tracking: GoalTracking,
  g: ReturnType<typeof getDictionary>["goals"],
  days: (count: number) => string
): string[] {
  if (tracking.state === "COMPLETED") return [];
  if (tracking.daysUntilStart > 0) {
    return [g.startsIn.replace("{days}", days(tracking.daysUntilStart))];
  }
  return [
    tracking.daysElapsed > 0
      ? g.elapsed.replace("{days}", days(tracking.daysElapsed))
      : g.startedToday,
    tracking.daysOverdue > 0
      ? g.overdueBy.replace("{days}", days(tracking.daysOverdue))
      : tracking.daysRemaining > 0
        ? g.remaining.replace("{days}", days(tracking.daysRemaining))
        : g.dueToday,
  ];
}

/**
 * Dynamic, request-time data region. `connection()` opts this subtree out of
 * prerendering; the surrounding <Suspense> keeps the page shell instant.
 */
export async function GoalsContent({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: Promise<SearchParams>;
}) {
  await connection();
  const params = await searchParams;
  const filters = filtersFromParams(params);
  const focusGoalId = typeof params.goal === "string" ? params.goal : null;
  const t = getDictionary(locale);

  let goals, totals, timeZone: string;
  try {
    [goals, totals, timeZone] = await Promise.all([
      getGoals(),
      getAudienceTotals(),
      getAppTimezone(),
    ]);
  } catch {
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription>{t.goals.loadError}</AlertDescription>
      </Alert>
    );
  }

  const { dateLocale, number, percent, days } = createFormatters(locale);
  const today = calendarDateInTimezone(new Date(), timeZone);

  const serialized: SerializedGoal[] = goals.map((goal) => {
    const isPercent = goal.category === "ENGAGEMENT";
    const amount = isPercent ? percent : number;
    const tracking = trackGoal(goal, today, timeZone);
    const { achievement } = goal;
    return {
      id: goal.id,
      title: goal.title,
      platformSlug: (goal.platform?.slug ?? null) as PlatformSlug | null,
      category: goal.category as GoalCategory,
      targetValue: goal.targetValue,
      currentValue: goal.currentValue,
      startDate: goal.startDate.toISOString().slice(0, 10),
      deadline: goal.deadline.toISOString().slice(0, 10),
      targetDisplay: amount(goal.targetValue),
      currentDisplay: amount(goal.currentValue),
      startDateLabel: formatCalendarDate(goal.startDate, dateLocale),
      deadlineLabel: formatCalendarDate(goal.deadline, dateLocale),
      autoUpdate: goal.autoUpdate,
      status: goal.status as GoalStatus,
      state: tracking.state,
      progress: tracking.progress,
      progressLabel: percent(tracking.progress),
      timelineLabels: timelineLabels(tracking, t.goals, days),
      milestones: goal.milestones.map((milestone) => ({
        id: milestone.id,
        title: milestone.title,
        targetValue: milestone.targetValue,
        targetDisplay: amount(milestone.targetValue),
        isReached: milestone.isReached,
        reachedAtLabel: milestone.reachedAt
          ? formatInTimezone(milestone.reachedAt, dateLocale, timeZone)
          : null,
      })),
      achievementLabel: achievement
        ? [
            `${t.goals.achievedOn}: ${formatInTimezone(achievement.unlockedAt, dateLocale, timeZone)}`,
            achievement.durationDays === null
              ? null
              : achievement.durationDays === 0
                ? t.goals.tookSameDay
                : t.goals.took.replace("{days}", days(achievement.durationDays)),
          ]
            .filter(Boolean)
            .join(" · ")
        : null,
      completedAtLabel: goal.completedAt
        ? formatInTimezone(goal.completedAt, dateLocale, timeZone)
        : null,
    };
  });

  return (
    <GoalsManager
      locale={locale}
      goals={serialized}
      initialFilters={filters}
      focusGoalId={focusGoalId}
      audienceTotals={Object.fromEntries(
        [...totals].map(([slug, total]) => [
          slug ?? "ALL",
          total === null ? null : number(total),
        ])
      )}
    />
  );
}
