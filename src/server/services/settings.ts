import type { Prisma } from "@prisma/client";
import { toActionError, type ActionResult } from "@/lib/errors";
import { toSettings, type Settings } from "@/lib/settings";
import { prisma } from "@/server/db/prisma";
import {
  automationSettingsSchema,
  preferenceSettingsSchema,
  storageSettingsSchema,
} from "@/server/validators/settings";

const ID = "default";

/** The saved settings, or the defaults until any are saved. */
export async function getSettings(): Promise<Settings> {
  return toSettings(await prisma.appSettings.findUnique({ where: { id: ID } }));
}

export async function getAppTimezone(): Promise<string> {
  return (await getSettings()).timezone;
}

type SaveResult = ActionResult<null>;

/** Save one section and leave the others as they are. */
function saveSection(
  db: Prisma.TransactionClient,
  data: Prisma.AppSettingsUncheckedUpdateInput & Partial<Settings>
) {
  return db.appSettings.upsert({
    where: { id: ID },
    create: { id: ID, ...(data as Partial<Settings>) },
    update: data,
  });
}

export async function saveAutomationSettings(raw: unknown): Promise<SaveResult> {
  try {
    const { intervalHours, ...rest } = automationSettingsSchema.parse(raw);
    const syncIntervalMinutes = intervalHours * 60;
    await prisma.$transaction(async (tx) => {
      const previous = toSettings(
        await tx.appSettings.findUnique({ where: { id: ID } })
      );
      await saveSection(tx, { ...rest, syncIntervalMinutes });
      if (previous.syncIntervalMinutes === syncIntervalMinutes) return;
      // Move upcoming syncs to the new interval, counted from the last one. An
      // account waiting after a failure keeps its retry or rate-limit pause.
      await tx.$executeRaw`
        UPDATE "PlatformConnection" AS c
        SET "nextSyncAt" =
          a."lastSyncedAt" + make_interval(mins => ${syncIntervalMinutes}::int)
        FROM "SocialAccount" AS a
        WHERE a."id" = c."socialAccountId"
          AND a."lastSyncedAt" IS NOT NULL
          AND 'SUCCESS' = (
            SELECT l."status"::text FROM "SyncLog" AS l
            WHERE l."socialAccountId" = a."id"
            ORDER BY l."startedAt" DESC LIMIT 1
          )`;
    });
    return { ok: true, data: null };
  } catch (error) {
    return toActionError(error);
  }
}

export async function savePreferenceSettings(raw: unknown): Promise<SaveResult> {
  try {
    await saveSection(prisma, preferenceSettingsSchema.parse(raw));
    return { ok: true, data: null };
  } catch (error) {
    return toActionError(error);
  }
}

export async function saveStorageSettings(raw: unknown): Promise<SaveResult> {
  try {
    await saveSection(prisma, storageSettingsSchema.parse(raw));
    return { ok: true, data: null };
  } catch (error) {
    return toActionError(error);
  }
}
