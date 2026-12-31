import Link from "next/link";
import { connection } from "next/server";
import { LayoutDashboardIcon, TrophyIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { getOverview } from "@/server/services/overview";
import { formatCalendarDate, formatInTimezone } from "@/lib/dates";
import { createFormatters } from "@/lib/format";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";
import {
  PLATFORM_SLUGS,
  platformSlugSchema,
} from "@/server/validators/social-account";

const LINK_CLASS =
  "rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

function StatTile({
  label,
  value,
  detail,
  href,
  children,
}: {
  label: string;
  value: string;
  detail: string;
  href: string;
  children?: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="flex flex-1 flex-col gap-1.5">
        <h2 className="text-xs font-medium text-muted-foreground">
          <Link href={href} className={LINK_CLASS}>
            {label}
          </Link>
        </h2>
        <p className="text-3xl font-semibold text-foreground">{value}</p>
        {children}
        <p className="text-xs leading-5 text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  );
}

function ListCard({
  title,
  empty,
  isEmpty,
  children,
}: {
  title: string;
  empty: string;
  isEmpty: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isEmpty ? (
          <p className="text-xs leading-5 text-muted-foreground">{empty}</p>
        ) : (
          <ul className="flex flex-col divide-y">{children}</ul>
        )}
      </CardContent>
    </Card>
  );
}

/** Request-time data region; the platform filter comes from the URL. */
export async function OverviewContent({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const t = getDictionary(locale);
  const o = t.overview;
  const slug = platformSlugSchema.safeParse((await searchParams).platform);
  const platform = slug.success ? slug.data : null;

  let overview;
  try {
    overview = await getOverview(platform);
  } catch {
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription>{o.loadError}</AlertDescription>
      </Alert>
    );
  }

  const { audience, goals, achievements, timeZone } = overview;
  const { dateLocale, number, percent, days } = createFormatters(locale);
  const instant = (date: Date) => formatInTimezone(date, dateLocale, timeZone);
  const goalsHref = (params: Record<string, string> = {}) => {
    const query = new URLSearchParams({
      ...(platform ? { platform } : {}),
      ...params,
    }).toString();
    return `/${locale}/goals${query ? `?${query}` : ""}`;
  };
  const platformsHref = `/${locale}/platforms`;
  const scopeLabel = (value: string | undefined) => {
    const parsed = platformSlugSchema.safeParse(value);
    return parsed.success ? t.platforms.names[parsed.data] : t.goals.globalBadge;
  };
  const measuredLabel = (measured: number, tracked: number) =>
    o.measured
      .replace("{measured}", number(measured))
      .replace("{tracked}", number(tracked));

  const filter = (
    <nav aria-label={o.filterLabel} className="flex flex-wrap gap-1.5">
      {[null, ...PLATFORM_SLUGS].map((option) => (
        <Button
          key={option ?? "all"}
          size="sm"
          variant={option === platform ? "secondary" : "ghost"}
          nativeButton={false}
          render={
            <Link
              href={option ? `/${locale}?platform=${option}` : `/${locale}`}
              aria-current={option === platform ? "true" : undefined}
              scroll={false}
            />
          }
        >
          {option ? t.platforms.names[option] : t.goals.allPlatforms}
        </Button>
      ))}
    </nav>
  );

  if (
    overview.accountsCount === 0 &&
    goals.total === 0 &&
    achievements.length === 0
  ) {
    return (
      <div className="flex flex-1 flex-col gap-5">
        {platform ? filter : null}
        <Empty className="flex-1 gap-6 rounded-2xl border border-dashed border-border bg-card/60 py-14">
          <EmptyHeader className="max-w-md gap-3">
            <EmptyMedia
              variant="icon"
              className="size-11 rounded-xl bg-primary/10 text-primary"
            >
              <LayoutDashboardIcon />
            </EmptyMedia>
            <EmptyTitle className="text-base font-semibold">
              {platform
                ? o.emptyPlatformTitle.replace(
                    "{platform}",
                    t.platforms.names[platform]
                  )
                : o.emptyTitle}
            </EmptyTitle>
            <EmptyDescription className="leading-6">
              {o.emptyDescription}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row flex-wrap justify-center">
            <Button
              nativeButton={false}
              render={<Link href={platformsHref} />}
            >
              {t.platforms.addAccount}
            </Button>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={`/${locale}/goals`} />}
            >
              {t.goals.addGoal}
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        {filter}
        {platform ? (
          <p className="text-xs text-muted-foreground">{o.globalExcluded}</p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label={o.audience}
          href={platform ? `${platformsHref}/${platform}` : platformsHref}
          value={audience.total === null ? "—" : number(audience.total)}
          detail={
            audience.total === null
              ? overview.accountsCount > 0 && audience.trackedAccounts === 0
                ? o.noTrackedAccounts
                : o.noAudience
              : measuredLabel(audience.measuredAccounts, audience.trackedAccounts)
          }
        />
        <StatTile
          label={o.activeGoals}
          href={goalsHref({ status: "OPEN" })}
          value={number(goals.active)}
          detail={o.activeNote}
        >
          {goals.overdue > 0 ? (
            <Link
              href={goalsHref({ status: "OVERDUE" })}
              className={`w-fit text-xs font-medium text-destructive ${LINK_CLASS}`}
            >
              {t.goals.states.OVERDUE}: {number(goals.overdue)}
            </Link>
          ) : null}
        </StatTile>
        <StatTile
          label={o.completedGoals}
          href={goalsHref({ status: "COMPLETED" })}
          value={number(goals.completed)}
          detail={o.ofAllGoals.replace("{total}", number(goals.total))}
        />
        <StatTile
          label={o.overallProgress}
          href={goalsHref({ status: "OPEN" })}
          value={
            goals.averageProgress === null ? "—" : percent(goals.averageProgress)
          }
          detail={goals.averageProgress === null ? o.noActiveGoals : o.progressNote}
        >
          {goals.averageProgress === null ? null : (
            <div
              role="progressbar"
              aria-label={o.overallProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={goals.averageProgress}
              aria-valuetext={percent(goals.averageProgress)}
              className="my-1 h-2 overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${goals.averageProgress}%` }}
              />
            </div>
          )}
        </StatTile>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ListCard title={o.audienceByPlatform} isEmpty={false} empty="">
          {audience.platforms.map((entry) => (
            <li
              key={entry.slug}
              className="flex items-start justify-between gap-3 py-2.5 first:pt-0"
            >
              <div className="min-w-0">
                <Link
                  href={`${platformsHref}/${entry.slug}`}
                  className={`text-sm font-medium ${LINK_CLASS}`}
                >
                  {t.platforms.names[entry.slug]}
                </Link>
                <p className="text-xs leading-5 text-muted-foreground">
                  {entry.trackedAccounts === 0
                    ? o.noTrackedAccounts
                    : entry.oldestRecordedAt
                      ? `${measuredLabel(entry.measuredAccounts, entry.trackedAccounts)} · ${o.recordedSince.replace("{date}", instant(entry.oldestRecordedAt))}`
                      : o.noCountYet}
                </p>
              </div>
              <div className="text-end">
                <p className="text-sm font-semibold tabular-nums">
                  {entry.total === null ? "—" : number(entry.total)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t.platforms.audienceNames[entry.slug]}
                </p>
              </div>
            </li>
          ))}
          <li className="pt-2.5 text-xs leading-5 text-muted-foreground">
            {o.audienceNote}
          </li>
        </ListCard>

        <ListCard
          title={o.upcomingDeadlines}
          isEmpty={goals.upcoming.length === 0}
          empty={o.noDeadlines}
        >
          {goals.upcoming.map(({ goal, tracking }) => (
            <li
              key={goal.id}
              className="flex items-start justify-between gap-3 py-2.5 first:pt-0"
            >
              <div className="min-w-0">
                <Link
                  href={goalsHref({ goal: goal.id })}
                  className={`text-sm font-medium break-words ${LINK_CLASS}`}
                >
                  {goal.title}
                </Link>
                <p className="text-xs leading-5 text-muted-foreground">
                  {scopeLabel(goal.platform?.slug)} · {percent(tracking.progress)}
                </p>
              </div>
              <div className="shrink-0 text-end">
                <p className="text-sm">
                  {tracking.daysRemaining === 0
                    ? t.goals.dueToday
                    : t.goals.remaining.replace(
                        "{days}",
                        days(tracking.daysRemaining)
                      )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatCalendarDate(goal.deadline, dateLocale)}
                </p>
              </div>
            </li>
          ))}
        </ListCard>

        <ListCard
          title={o.recentAchievements}
          isEmpty={achievements.length === 0}
          empty={o.noAchievements}
        >
          {achievements.map((achievement) => (
            <li
              key={achievement.id}
              className="flex items-start gap-2.5 py-2.5 first:pt-0"
            >
              <TrophyIcon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-signal"
              />
              <div className="min-w-0">
                {achievement.goalId ? (
                  <Link
                    href={goalsHref({ goal: achievement.goalId })}
                    className={`text-sm font-medium break-words ${LINK_CLASS}`}
                  >
                    {achievement.title}
                  </Link>
                ) : (
                  <span className="text-sm font-medium break-words">
                    {achievement.title}
                  </span>
                )}
                <p className="text-xs leading-5 text-muted-foreground">
                  {[
                    scopeLabel(achievement.platform?.slug),
                    instant(achievement.unlockedAt),
                    achievement.durationDays === null
                      ? null
                      : achievement.durationDays === 0
                        ? t.goals.tookSameDay
                        : t.goals.took.replace(
                            "{days}",
                            days(achievement.durationDays)
                          ),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </li>
          ))}
        </ListCard>
      </div>
    </div>
  );
}
