import { connection } from "next/server";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { GoalsManager, type SerializedGoal } from "@/components/goals/goals-manager";
import { getGoals } from "@/server/services/goals";
import { getAppTimezone } from "@/server/services/settings";
import {
  calendarDateInTimezone,
  trackGoal,
  type GoalTracking,
} from "@/lib/goal-tracking";
import { formatCalendarDate, formatInTimezone } from "@/lib/dates";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";
import type { GoalCategory, GoalStatus } from "@/server/validators/goal";
import type { PlatformSlug } from "@/server/validators/social-account";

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
export async function GoalsContent({ locale }: { locale: Locale }) {
  await connection();
  const t = getDictionary(locale);

  let goals, timeZone: string;
  try {
    [goals, timeZone] = await Promise.all([getGoals(), getAppTimezone()]);
  } catch {
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription>{t.goals.loadError}</AlertDescription>
      </Alert>
    );
  }

  const dateLocale = locale === "ar" ? "ar-EG-u-ca-gregory" : "en-GB";
  const numberFormatter = new Intl.NumberFormat(dateLocale, {
    maximumFractionDigits: 2,
  });
  // `unit` formatting applies each language's plural rules (e.g. Arabic dual).
  const dayFormatter = new Intl.NumberFormat(dateLocale, {
    style: "unit",
    unit: "day",
    unitDisplay: "long",
  });
  const days = (count: number) => dayFormatter.format(count);
  const today = calendarDateInTimezone(new Date(), timeZone);

  const serialized: SerializedGoal[] = goals.map((goal) => {
    const isPercent = goal.category === "ENGAGEMENT";
    const amount = (value: number) =>
      `${numberFormatter.format(value)}${isPercent ? "%" : ""}`;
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
      status: goal.status as GoalStatus,
      state: tracking.state,
      progress: tracking.progress,
      progressLabel: `${numberFormatter.format(tracking.progress)}%`,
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

  return <GoalsManager locale={locale} goals={serialized} />;
}
