import { parseCalendarDate } from "@/lib/dates";

/**
 * Goal tracking rules (Phase 06). Pure functions: "today" is always passed in,
 * and every calendar date is a UTC-midnight Date (see src/lib/dates.ts).
 */

const DAY_MS = 86_400_000;

/** Displayed state. Derived on read, never stored. */
export const GOAL_TRACKING_STATES = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "OVERDUE",
  "PAUSED",
  "COMPLETED",
] as const;
export type GoalTrackingState = (typeof GOAL_TRACKING_STATES)[number];

type StoredStatus = "ACTIVE" | "PAUSED" | "COMPLETED" | "MISSED";

/** The calendar date of an instant in a timezone, as UTC midnight. */
export function calendarDateInTimezone(instant: Date, timeZone: string): Date {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return parseCalendarDate(`${get("year")}-${get("month")}-${get("day")}`);
}

/** Whole days from one calendar date to another (negative if `to` is earlier). */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

export function isTargetReached(currentValue: number, targetValue: number) {
  return currentValue >= targetValue;
}

/**
 * Progress for display: 0–100, rounded down so an unfinished goal never shows
 * 100%, and capped so a surpassed goal never shows more.
 */
export function progressPercent(currentValue: number, targetValue: number) {
  if (isTargetReached(currentValue, targetValue)) return 100;
  const percent = Math.floor((currentValue / targetValue) * 100 + 1e-9);
  return Math.min(99, Math.max(0, percent));
}

export type GoalTracking = {
  state: GoalTrackingState;
  progress: number;
  /** Days since the start date; stops counting at completion. */
  daysElapsed: number;
  /** Days until the deadline, 0 on or after it. */
  daysRemaining: number;
  /** Days past the deadline, 0 on or before it. */
  daysOverdue: number;
  /** Days until the start date, 0 once started. */
  daysUntilStart: number;
};

export function trackGoal(
  goal: {
    status: StoredStatus;
    currentValue: number;
    targetValue: number;
    startDate: Date;
    deadline: Date;
    completedAt: Date | null;
  },
  today: Date,
  timeZone: string
): GoalTracking {
  const isCompleted = goal.status === "COMPLETED";
  const end =
    isCompleted && goal.completedAt
      ? calendarDateInTimezone(goal.completedAt, timeZone)
      : today;

  let state: GoalTrackingState = "IN_PROGRESS";
  if (isCompleted) state = "COMPLETED";
  else if (goal.status === "PAUSED") state = "PAUSED";
  else if (today < goal.startDate) state = "NOT_STARTED";
  else if (today > goal.deadline) state = "OVERDUE";

  return {
    state,
    progress: progressPercent(goal.currentValue, goal.targetValue),
    daysElapsed: Math.max(0, daysBetween(goal.startDate, end)),
    daysRemaining: Math.max(0, daysBetween(end, goal.deadline)),
    daysOverdue: Math.max(0, daysBetween(goal.deadline, end)),
    daysUntilStart: Math.max(0, daysBetween(end, goal.startDate)),
  };
}

/**
 * The status to store after a write.
 *
 * - Paused goals stay paused, even at the target.
 * - Reaching the target completes the goal.
 * - A completed goal that had reached its target reopens when a correction
 *   takes it back below the target. One completed by hand early stays completed.
 */
export function resolveStoredStatus(
  requested: "ACTIVE" | "PAUSED" | "COMPLETED",
  next: { currentValue: number; targetValue: number },
  previous: {
    status: StoredStatus;
    currentValue: number;
    targetValue: number;
  } | null
): "ACTIVE" | "PAUSED" | "COMPLETED" {
  if (requested === "PAUSED") return "PAUSED";
  if (isTargetReached(next.currentValue, next.targetValue)) return "COMPLETED";
  if (
    requested === "COMPLETED" &&
    previous?.status === "COMPLETED" &&
    isTargetReached(previous.currentValue, previous.targetValue)
  ) {
    return "ACTIVE";
  }
  return requested;
}
