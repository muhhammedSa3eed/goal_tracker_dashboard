import { DEFAULT_TIMEZONE } from "@/lib/dates";
import { prisma } from "@/server/db/prisma";

/** The configured app timezone, or the default until settings exist (Phase 11). */
export async function getAppTimezone(): Promise<string> {
  const settings = await prisma.appSettings.findUnique({
    where: { id: "default" },
    select: { timezone: true },
  });
  return settings?.timezone ?? DEFAULT_TIMEZONE;
}
