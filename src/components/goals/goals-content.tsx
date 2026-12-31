import { connection } from "next/server";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { GoalsManager, type SerializedGoal } from "@/components/goals/goals-manager";
import { getGoals } from "@/server/services/goals";
import { formatCalendarDate, formatInTimezone } from "@/lib/dates";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";
import type { GoalCategory, GoalStatus } from "@/server/validators/goal";
import type { PlatformSlug } from "@/server/validators/social-account";

/**
 * Dynamic, request-time data region. `connection()` opts this subtree out of
 * prerendering; the surrounding <Suspense> keeps the page shell instant.
 */
export async function GoalsContent({ locale }: { locale: Locale }) {
  await connection();
  const t = getDictionary(locale);

  let goals;
  try {
    goals = await getGoals();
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

  const serialized: SerializedGoal[] = goals.map((goal) => {
    const isPercent = goal.category === "ENGAGEMENT";
    return {
      id: goal.id,
      title: goal.title,
      platformSlug: (goal.platform?.slug ?? null) as PlatformSlug | null,
      category: goal.category as GoalCategory,
      targetValue: goal.targetValue,
      currentValue: goal.currentValue,
      startDate: goal.startDate.toISOString().slice(0, 10),
      deadline: goal.deadline.toISOString().slice(0, 10),
      targetDisplay: `${numberFormatter.format(goal.targetValue)}${isPercent ? "%" : ""}`,
      currentDisplay: `${numberFormatter.format(goal.currentValue)}${isPercent ? "%" : ""}`,
      startDateLabel: formatCalendarDate(goal.startDate, dateLocale),
      deadlineLabel: formatCalendarDate(goal.deadline, dateLocale),
      status: goal.status as GoalStatus,
      completedAtLabel: goal.completedAt
        ? formatInTimezone(goal.completedAt, dateLocale)
        : null,
    };
  });

  return <GoalsManager locale={locale} goals={serialized} />;
}
