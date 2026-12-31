import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { getSettings } from "@/server/services/settings";

/**
 * Synced entries that charts never use: older than the limit, and followed on
 * the same local day by another synced entry for every count they hold. The last
 * synced value of each count on each day always stays, as do hand-entered ones.
 */
function superseded(days: number, timeZone: string) {
  const localDay = (alias: string) =>
    Prisma.sql`(${Prisma.raw(alias)}."recordedAt" AT TIME ZONE ${timeZone})::date`;
  const replaced = (column: "followers" | "views" | "postsCount") => {
    const name = Prisma.raw(`"${column}"`);
    return Prisma.sql`(s.${name} IS NULL OR EXISTS (
      SELECT 1 FROM "MetricSnapshot" AS later
      WHERE later."socialAccountId" = s."socialAccountId"
        AND later."rawPayload"->>'source' = 'api'
        AND later.${name} IS NOT NULL
        AND (later."recordedAt", later."id") > (s."recordedAt", s."id")
        AND ${localDay("later")} = ${localDay("s")}
    ))`;
  };
  return Prisma.sql`FROM "MetricSnapshot" AS s
    WHERE s."rawPayload"->>'source' = 'api'
      AND ${localDay("s")} < (now() AT TIME ZONE ${timeZone})::date - ${days}::int
      AND NOT (s."followers" IS NULL AND s."views" IS NULL AND s."postsCount" IS NULL)
      AND ${replaced("followers")}
      AND ${replaced("views")}
      AND ${replaced("postsCount")}`;
}

/** How many entries thinning with this limit would remove right now. */
export async function countThinnable(days: number, timeZone: string) {
  const [{ count }] = await prisma.$queryRaw<{ count: number }[]>`
    SELECT count(*)::int AS count ${superseded(days, timeZone)}`;
  return count;
}

/** Remove superseded entries if the owner chose a limit. Returns how many. */
export async function thinOldEntries(): Promise<number> {
  const { thinAfterDays, timezone } = await getSettings();
  if (thinAfterDays === null) return 0;
  return prisma.$executeRaw`DELETE ${superseded(thinAfterDays, timezone)}`;
}
