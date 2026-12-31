import { trackGoal, type GoalTrackingState } from "@/lib/goal-tracking";

/** Overview rules (Phase 07). Pure functions over rows already read. */

export const OVERVIEW_LIST_LIMIT = 5;

/** "Active" on the overview: started, unfinished, and not paused. */
export function isOpenState(state: GoalTrackingState) {
  return state === "IN_PROGRESS" || state === "OVERDUE";
}

export type AudienceSummary = {
  /** Sum of the latest counts, or null when no account has one. */
  total: number | null;
  measuredAccounts: number;
  trackedAccounts: number;
  /** The oldest of the counts in the total. */
  oldestRecordedAt: Date | null;
};

/**
 * Sum each account's latest count. Accounts with tracking paused are left out,
 * and accounts without a count are reported as missing, never treated as 0.
 */
export function summarizeAudience(
  accounts: {
    isActive: boolean;
    latestFollowers: { followers: number; recordedAt: Date } | null;
  }[]
): AudienceSummary {
  const tracked = accounts.filter((account) => account.isActive);
  const measured = tracked.flatMap((account) => account.latestFollowers ?? []);
  return {
    total: measured.length
      ? measured.reduce((sum, entry) => sum + entry.followers, 0)
      : null,
    measuredAccounts: measured.length,
    trackedAccounts: tracked.length,
    oldestRecordedAt: measured.length
      ? new Date(Math.min(...measured.map((entry) => entry.recordedAt.getTime())))
      : null,
  };
}

type GoalRow = Parameters<typeof trackGoal>[0] & { id: string; title: string };

export function summarizeGoals<Goal extends GoalRow>(
  goals: Goal[],
  today: Date,
  timeZone: string
) {
  const tracked = goals.map((goal) => ({
    goal,
    tracking: trackGoal(goal, today, timeZone),
  }));
  const open = tracked.filter(({ tracking }) => isOpenState(tracking.state));

  return {
    total: goals.length,
    active: open.length,
    overdue: open.filter(({ tracking }) => tracking.state === "OVERDUE").length,
    completed: tracked.filter(({ tracking }) => tracking.state === "COMPLETED")
      .length,
    /** Average progress of the active goals, or null when there are none. */
    averageProgress: open.length
      ? Math.floor(
          open.reduce((sum, { tracking }) => sum + tracking.progress, 0) /
            open.length
        )
      : null,
    /** Unfinished goals due today or later, soonest first. */
    upcoming: tracked
      .filter(
        ({ tracking }) =>
          tracking.state === "IN_PROGRESS" || tracking.state === "NOT_STARTED"
      )
      .sort((a, b) => a.goal.deadline.getTime() - b.goal.deadline.getTime())
      .slice(0, OVERVIEW_LIST_LIMIT),
  };
}
