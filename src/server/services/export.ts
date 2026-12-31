import { toCsv, type CsvValue } from "@/lib/csv";
import { prisma } from "@/server/db/prisma";

/**
 * The owner's data for download. Every field is listed by name: platform tokens
 * and internal sync state are never part of an export.
 */
export const EXPORT_DATASETS = [
  "accounts",
  "counts",
  "goals",
  "goal-history",
  "milestones",
  "achievements",
] as const;
export type ExportDataset = (typeof EXPORT_DATASETS)[number];

type Row = Record<string, CsvValue>;

/** Goal dates are calendar days, not moments. */
const day = (date: Date) => date.toISOString().slice(0, 10);

const HEADERS: Record<ExportDataset, string[]> = {
  accounts: ["id", "platform", "displayName", "handle", "url", "isTracked", "connectionStatus", "lastSyncedAt", "createdAt"],
  counts: ["accountId", "platform", "handle", "recordedAt", "followers", "views", "postsCount", "source"],
  goals: ["id", "title", "platform", "category", "targetValue", "currentValue", "startDate", "deadline", "status", "completedAt", "autoUpdate", "createdAt"],
  "goal-history": ["goalId", "goalTitle", "recordedAt", "value", "targetValue"],
  milestones: ["goalId", "goalTitle", "title", "targetValue", "isReached", "reachedAt"],
  achievements: ["title", "platform", "goalId", "unlockedAt", "durationDays"],
};

const READERS: Record<ExportDataset, () => Promise<Row[]>> = {
  accounts: async () =>
    (
      await prisma.socialAccount.findMany({
        orderBy: { createdAt: "asc" },
        include: { platform: true },
      })
    ).map((account) => ({
      id: account.id,
      platform: account.platform.slug,
      displayName: account.displayName,
      handle: account.handle,
      url: account.url,
      isTracked: account.isActive,
      connectionStatus: account.connectionStatus,
      lastSyncedAt: account.lastSyncedAt,
      createdAt: account.createdAt,
    })),
  counts: async () =>
    (
      await prisma.metricSnapshot.findMany({
        orderBy: { recordedAt: "asc" },
        include: { socialAccount: { include: { platform: true } } },
      })
    ).map((entry) => {
      const source = (entry.rawPayload as { source?: unknown } | null)?.source;
      return {
        accountId: entry.socialAccountId,
        platform: entry.socialAccount.platform.slug,
        handle: entry.socialAccount.handle,
        recordedAt: entry.recordedAt,
        followers: entry.followers,
        views: entry.views,
        postsCount: entry.postsCount,
        source: typeof source === "string" ? source : null,
      };
    }),
  goals: async () =>
    (
      await prisma.goal.findMany({
        orderBy: { createdAt: "asc" },
        include: { platform: true },
      })
    ).map((goal) => ({
      id: goal.id,
      title: goal.title,
      platform: goal.platform?.slug ?? null,
      category: goal.category,
      targetValue: goal.targetValue,
      currentValue: goal.currentValue,
      startDate: day(goal.startDate),
      deadline: day(goal.deadline),
      status: goal.status,
      completedAt: goal.completedAt,
      autoUpdate: goal.autoUpdate,
      createdAt: goal.createdAt,
    })),
  "goal-history": async () =>
    (
      await prisma.goalProgressEntry.findMany({
        orderBy: { recordedAt: "asc" },
        include: { goal: { select: { title: true } } },
      })
    ).map((entry) => ({
      goalId: entry.goalId,
      goalTitle: entry.goal.title,
      recordedAt: entry.recordedAt,
      value: entry.value,
      targetValue: entry.targetValue,
    })),
  milestones: async () =>
    (
      await prisma.milestone.findMany({
        orderBy: { createdAt: "asc" },
        include: { goal: { select: { title: true } } },
      })
    ).map((milestone) => ({
      goalId: milestone.goalId,
      goalTitle: milestone.goal.title,
      title: milestone.title,
      targetValue: milestone.targetValue,
      isReached: milestone.isReached,
      reachedAt: milestone.reachedAt,
    })),
  // Achievements outlive their goal, so the goal id can be empty.
  achievements: async () =>
    (
      await prisma.achievement.findMany({
        orderBy: { unlockedAt: "asc" },
        include: { platform: true },
      })
    ).map((achievement) => ({
      title: achievement.title,
      platform: achievement.platform?.slug ?? null,
      goalId: achievement.goalId,
      unlockedAt: achievement.unlockedAt,
      durationDays: achievement.durationDays,
    })),
};

export async function exportCsv(dataset: ExportDataset): Promise<string> {
  const headers = HEADERS[dataset];
  const rows = await READERS[dataset]();
  return toCsv(
    headers,
    rows.map((row) => headers.map((header) => row[header]))
  );
}

export async function exportJson(): Promise<string> {
  const data = await Promise.all(
    EXPORT_DATASETS.map(async (name) => [name, await READERS[name]()] as const)
  );
  return JSON.stringify(
    { exportedAt: new Date(), ...Object.fromEntries(data) },
    null,
    2
  );
}
