import {
  calendarDateInTimezone,
  daysBetween,
  progressPercent,
} from "@/lib/goal-tracking";

/**
 * Chart history rules (Phase 08). Pure functions: days are UTC-midnight
 * timestamps of calendar dates in the app timezone.
 */

const DAY_MS = 86_400_000;

export const ANALYTICS_PERIODS = ["7", "30", "90", "all"] as const;
export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number];
export const DEFAULT_PERIOD: AnalyticsPeriod = "30";

/** First day of a period that ends today, or null for all time. */
export function periodStart(period: AnalyticsPeriod, today: number) {
  return period === "all" ? null : today - (Number(period) - 1) * DAY_MS;
}

type Dated = { recordedAt: Date };

/** The last entry of each day, oldest first. Later entries correct earlier ones. */
export function lastOfEachDay<T extends Dated>(entries: T[], timeZone: string) {
  const byDay = new Map<number, T>();
  const ordered = [...entries].sort(
    (a, b) => a.recordedAt.getTime() - b.recordedAt.getTime()
  );
  for (const entry of ordered) {
    byDay.set(calendarDateInTimezone(entry.recordedAt, timeZone).getTime(), entry);
  }
  return [...byDay].map(([day, entry]) => ({ day, entry }));
}

export type SeriesPoint = {
  day: number;
  value: number;
  /** False for a value carried to the edge of the period, not entered that day. */
  recorded: boolean;
};

export type MetricReading = Dated & { value: number };

export type MetricHistory = {
  points: (SeriesPoint & { accounts: number })[];
  latest: number;
  lastRecordedDay: number;
  /** Growth over accounts with two or more usable entries, or null. */
  change: { absolute: number; percent: number | null; since: number } | null;
};

/**
 * Combine the readings of one platform's accounts.
 *
 * Each account's last value is carried forward, so updating one account never
 * makes the total dip. Change compares each account with itself: an account's
 * first entry raises the total but is not counted as growth.
 */
export function platformHistory(
  accounts: MetricReading[][],
  start: number | null,
  timeZone: string
): MetricHistory | null {
  const daily = accounts
    .map((readings) =>
      lastOfEachDay(readings, timeZone).map(({ day, entry }) => ({
        day,
        value: entry.value,
      }))
    )
    .filter((days) => days.length > 0);
  if (daily.length === 0) return null;

  const from = start ?? -Infinity;
  const totalOn = (day: number) => {
    const known = daily.flatMap(
      (days) => days.findLast((entry) => entry.day <= day) ?? []
    );
    return {
      value: known.reduce((sum, entry) => sum + entry.value, 0),
      accounts: known.length,
    };
  };

  const allDays = [...new Set(daily.flat().map((entry) => entry.day))].sort(
    (a, b) => a - b
  );
  const points = allDays
    .filter((day) => day >= from)
    .map((day) => ({ day, ...totalOn(day), recorded: true }));
  if (start !== null && allDays[0] < start && points.length && points[0].day > start) {
    points.unshift({ day: start, ...totalOn(start), recorded: false });
  }

  let absolute = 0;
  let base = 0;
  let since = Infinity;
  for (const days of daily) {
    const last = days[days.length - 1];
    const first = days.findLast((entry) => entry.day <= from) ?? days[0];
    if (first.day >= last.day) continue;
    absolute += last.value - first.value;
    base += first.value;
    since = Math.min(since, Math.max(first.day, from));
  }

  const lastDay = allDays[allDays.length - 1];
  return {
    points,
    latest: totalOn(lastDay).value,
    lastRecordedDay: lastDay,
    change: Number.isFinite(since)
      ? { absolute, percent: base > 0 ? (absolute / base) * 100 : null, since }
      : null,
  };
}

/**
 * A goal's progress over time, each day measured against the target it had
 * then. A goal keeps its value until changed, so the line runs to today.
 */
export function goalHistory(
  entries: (Dated & { value: number; targetValue: number })[],
  start: number | null,
  today: number,
  timeZone: string
): (SeriesPoint & { amount: number; targetValue: number })[] {
  const daily = lastOfEachDay(entries, timeZone).map(({ day, entry }) => ({
    day,
    value: progressPercent(entry.value, entry.targetValue),
    amount: entry.value,
    targetValue: entry.targetValue,
    recorded: true,
  }));
  if (daily.length === 0) return [];

  const points = daily.filter(({ day }) => start === null || day >= start);
  if (start !== null && points[0]?.day !== start) {
    const before = daily.findLast(({ day }) => day < start);
    if (before) points.unshift({ ...before, day: start, recorded: false });
  }
  const last = points[points.length - 1];
  if (last && last.day < today) {
    points.push({ ...last, day: today, recorded: false });
  }
  return points;
}

/** Up to `max` evenly spaced whole days, always including both ends. */
export function dayTicks(start: number, end: number, max = 5): number[] {
  const span = daysBetween(new Date(start), new Date(end));
  const steps = Math.min(span, max - 1);
  if (steps < 1) return [start];
  return Array.from(
    { length: steps + 1 },
    (_, index) => start + Math.round((span * index) / steps) * DAY_MS
  );
}
