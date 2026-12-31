import { prisma } from "@/server/db/prisma";
import { followAudience } from "@/server/services/goals";
import { getAudienceTotals } from "@/server/services/platforms";

/**
 * Bring goals that follow follower counts up to date. Call after anything that
 * changes the saved counts or which accounts are tracked. Never throws: the
 * change that triggered it is already saved.
 */
export async function refreshAutomaticGoals() {
  try {
    const goals = await prisma.goal.findMany({
      where: {
        autoUpdate: true,
        category: "FOLLOWERS",
        status: { in: ["ACTIVE", "MISSED"] },
      },
      select: { id: true, platform: { select: { slug: true } } },
    });
    if (goals.length === 0) return;

    const totals = await getAudienceTotals();
    for (const goal of goals) {
      const total = totals.get(goal.platform?.slug ?? null) ?? null;
      if (total !== null) await followAudience(goal.id, total);
    }
  } catch (error) {
    console.error(
      "[AutomaticGoals]",
      error instanceof Error ? error.name : "Unknown error"
    );
  }
}
