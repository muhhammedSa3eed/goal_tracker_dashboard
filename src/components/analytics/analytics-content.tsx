import Link from "next/link";
import { connection } from "next/server";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChartTable } from "@/components/analytics/chart-table";
import { GoalHistoryChart } from "@/components/analytics/goal-history-chart";
import { TimeChart } from "@/components/analytics/time-chart";
import { FilterLinks } from "@/components/shared/filter-links";
import { getAnalytics } from "@/server/services/analytics";
import {
  ANALYTICS_PERIODS,
  type MetricHistory,
} from "@/lib/analytics";
import { createDateFormatters, createFormatters } from "@/lib/format";
import { platformFromParam } from "@/lib/settings";
import { getSettings } from "@/server/services/settings";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";
import {
  PLATFORM_SLUGS,
  type PlatformSlug,
} from "@/server/validators/social-account";

/** Color follows the platform, never its position in a filtered list. */
const PLATFORM_COLORS: Record<PlatformSlug, string> = {
  youtube: "var(--chart-1)",
  instagram: "var(--chart-2)",
  tiktok: "var(--chart-3)",
};

function ChartCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription className="text-xs leading-5">
          {description}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  );
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed px-4 py-8 text-center text-xs leading-5 text-muted-foreground">
      {children}
    </p>
  );
}

/** Request-time data region; period and platform come from the URL. */
export async function AnalyticsContent({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const params = await searchParams;
  const t = getDictionary(locale);
  const a = t.analytics;

  let settings, platform: PlatformSlug | null, period, data;
  try {
    settings = await getSettings();
    platform = platformFromParam(params.platform, settings.defaultPlatform);
    period =
      ANALYTICS_PERIODS.find((option) => option === params.period) ??
      settings.defaultPeriod;
    data = await getAnalytics(platform, period);
  } catch {
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription>{a.loadError}</AlertDescription>
      </Alert>
    );
  }

  const { today, start, platforms, goals } = data;
  const { number, percent, signed } = createFormatters(locale);
  const { calendarDate } = createDateFormatters(locale, settings);
  const dayLabel = (day: number) => calendarDate(new Date(day));
  const href = (next: { period?: string; platform?: PlatformSlug | null }) => {
    const query = new URLSearchParams();
    const nextPeriod = next.period ?? period;
    const nextPlatform = next.platform === undefined ? platform : next.platform;
    // Saved defaults need no parameter; anything else is explicit.
    if (nextPeriod !== settings.defaultPeriod) query.set("period", nextPeriod);
    if (nextPlatform !== settings.defaultPlatform) {
      query.set("platform", nextPlatform ?? "all");
    }
    const text = query.toString();
    return `/${locale}/analytics${text ? `?${text}` : ""}`;
  };
  /** All time starts at the first point drawn. */
  const chartStart = (points: { day: number }[]) =>
    start ?? Math.min(today, ...points.map((point) => point.day));

  const changeLabel = (history: MetricHistory | null) =>
    history?.change
      ? `${signed(history.change.absolute)}${
          history.change.percent === null
            ? ""
            : ` (${signed(history.change.percent)}%)`
        }`
      : "—";
  /** Why a metric has no line in this period. */
  const missingNote = (history: MetricHistory | null, trackedAccounts: number) =>
    trackedAccounts === 0
      ? t.overview.noTrackedAccounts
      : history === null
        ? a.noEntries
        : a.noEntriesInPeriod
            .replace("{value}", number(history.latest))
            .replace("{date}", dayLabel(history.lastRecordedDay));

  const audience = platforms.flatMap(({ slug: key, followers }) =>
    followers && followers.points.length > 0
      ? [{ key, label: t.platforms.names[key], points: followers.points }]
      : []
  );
  const audienceDays = [
    ...new Set(
      audience.flatMap(({ points }) =>
        points.filter((point) => point.recorded).map((point) => point.day)
      )
    ),
  ].sort((x, y) => y - x);
  const accountsHeader = (key: PlatformSlug) =>
    `${t.platforms.names[key]} (${t.platforms.audienceNames[key]})`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap gap-x-6 gap-y-1.5">
          <FilterLinks
            label={a.periodLabel}
            options={ANALYTICS_PERIODS.map((option) => ({
              label: a.periods[option],
              href: href({ period: option }),
              isActive: option === period,
            }))}
          />
          <FilterLinks
            label={t.overview.filterLabel}
            options={[null, ...PLATFORM_SLUGS].map((option) => ({
              label: option ? t.platforms.names[option] : t.goals.allPlatforms,
              href: href({ platform: option }),
              isActive: option === platform,
            }))}
          />
        </div>
        <p className="text-xs leading-5 text-muted-foreground">{a.dataNote}</p>
      </div>

      <ChartCard title={a.audienceTitle} description={a.audienceNote}>
        {audience.length > 0 ? (
          <>
            <TimeChart
              label={a.audienceTitle}
              series={audience.map((series) => ({
                ...series,
                color: PLATFORM_COLORS[series.key],
              }))}
              start={chartStart(audience.flatMap(({ points }) => points))}
              end={today}
              locale={locale}
              carriedLabel={a.carried}
              dateFormat={settings.dateFormat}
            />
            <ChartTable
              summary={a.showTable}
              headers={[a.date, ...audience.map(({ key }) => accountsHeader(key))]}
              rows={audienceDays.map((day) => [
                dayLabel(day),
                ...audience.map(({ points }) => {
                  const point = points.find(
                    (entry) => entry.day === day && entry.recorded
                  );
                  return point
                    ? `${number(point.value)} · ${a.accounts.replace("{count}", number(point.accounts))}`
                    : "—";
                }),
              ])}
            />
          </>
        ) : (
          <EmptyNote>
            {platforms.some(({ followers }) => followers)
              ? a.noneInPeriod
              : a.noAudience}{" "}
            <Link
              href={`/${locale}/platforms`}
              className="font-medium text-foreground underline underline-offset-4"
            >
              {t.platforms.updateCounts}
            </Link>
          </EmptyNote>
        )}

        <div>
          <h3 className="mb-2 text-sm font-medium">{a.comparisonTitle}</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.platforms.platform}</TableHead>
                <TableHead>{a.latest}</TableHead>
                <TableHead>{a.change}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {platforms.map(({ slug: key, followers, trackedAccounts }) => (
                <TableRow key={key}>
                  <TableCell className="font-medium">
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-0.5 w-4 rounded-full"
                        style={{ background: PLATFORM_COLORS[key] }}
                      />
                      {t.platforms.names[key]}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-normal tabular-nums">
                    {followers ? number(followers.latest) : "—"}
                    <span className="block text-xs text-muted-foreground">
                      {trackedAccounts === 0
                        ? t.overview.noTrackedAccounts
                        : t.platforms.audienceNames[key]}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-normal tabular-nums">
                    <bdi>{changeLabel(followers)}</bdi>
                    <span className="block text-xs text-muted-foreground">
                      {followers?.change
                        ? a.changeSince.replace(
                            "{date}",
                            dayLabel(followers.change.since)
                          )
                        : trackedAccounts > 0
                          ? a.needsTwo
                          : null}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ChartCard>

      <ChartCard title={a.viewsTitle} description={a.viewsNote}>
        <div className="grid gap-4 lg:grid-cols-3">
          {platforms.map(({ slug: key, views, trackedAccounts }) => (
            <section
              key={key}
              className="flex min-w-0 flex-col gap-2 rounded-lg border p-3"
            >
              <h3 className="text-sm font-medium">{t.platforms.names[key]}</h3>
              {views && views.points.length > 0 ? (
                <>
                  <p className="text-xs text-muted-foreground">
                    <span className="text-lg font-semibold text-foreground">
                      {number(views.latest)}
                    </span>{" "}
                    <bdi>{changeLabel(views)}</bdi>
                  </p>
                  <TimeChart
                    label={`${a.viewsTitle}: ${t.platforms.names[key]}`}
                    series={[
                      {
                        key: "views",
                        label: a.views,
                        color: PLATFORM_COLORS[key],
                        points: views.points,
                      },
                    ]}
                    start={chartStart(views.points)}
                    end={today}
                    locale={locale}
                    carriedLabel={a.carried}
                    dateFormat={settings.dateFormat}
                    className="h-44"
                  />
                  <ChartTable
                    summary={a.showTable}
                    headers={[a.date, a.views]}
                    rows={views.points
                      .filter((point) => point.recorded)
                      .reverse()
                      .map((point) => [dayLabel(point.day), number(point.value)])}
                  />
                </>
              ) : (
                <EmptyNote>{missingNote(views, trackedAccounts)}</EmptyNote>
              )}
            </section>
          ))}
        </div>
      </ChartCard>

      <ChartCard
        title={a.goalsTitle}
        description={
          platform ? `${a.goalsNote} ${t.overview.globalExcluded}` : a.goalsNote
        }
      >
        {goals.length > 0 ? (
          <GoalHistoryChart
            goals={goals.map((goal) => {
              const amount = goal.category === "ENGAGEMENT" ? percent : number;
              return {
                id: goal.id,
                title: goal.title,
                points: goal.points.map(({ day, value, recorded }) => ({
                  day,
                  value,
                  recorded,
                })),
                start: chartStart(goal.points),
                rows: goal.points
                  .filter((point) => point.recorded)
                  .reverse()
                  .map((point) => [
                    dayLabel(point.day),
                    percent(point.value),
                    amount(point.amount),
                    amount(point.targetValue),
                  ]),
              };
            })}
            end={today}
            locale={locale}
            dateFormat={settings.dateFormat}
            a={a}
          />
        ) : (
          <EmptyNote>
            {a.noGoals}{" "}
            <Link
              href={`/${locale}/goals`}
              className="font-medium text-foreground underline underline-offset-4"
            >
              {t.goals.addGoal}
            </Link>
          </EmptyNote>
        )}
      </ChartCard>
    </div>
  );
}
