import { DEFAULT_TIMEZONE } from "@/lib/dates";
import {
  DEFAULT_SYNC_INTERVAL_MINUTES,
  normalizeInterval,
} from "@/lib/sync-schedule";
import { prisma } from "@/server/db/prisma";

const readSettings = () =>
  prisma.appSettings.findUnique({ where: { id: "default" } });

/** The configured app timezone, or the default until settings exist (Phase 11). */
export async function getAppTimezone(): Promise<string> {
  return (await readSettings())?.timezone ?? DEFAULT_TIMEZONE;
}

/** Automatic sync settings, with the defaults until any are saved. */
export async function getSyncSettings() {
  const settings = await readSettings();
  return {
    isEnabled: settings?.autoSyncEnabled ?? true,
    intervalMinutes: normalizeInterval(
      settings?.syncIntervalMinutes ?? DEFAULT_SYNC_INTERVAL_MINUTES
    ),
  };
}
