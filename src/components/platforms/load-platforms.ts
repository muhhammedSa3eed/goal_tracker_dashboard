import { isConnectable } from "@/lib/platform-metrics";
import { createDateFormatters, createFormatters } from "@/lib/format";
import type { Settings } from "@/lib/settings";
import { isWorkerRunning } from "@/lib/sync-schedule";
import type { SerializedPlatform } from "@/components/platforms/platforms-manager";
import { getProviderConfig } from "@/server/integrations";
import {
  getManualEntries,
  getPlatformsWithAccounts,
} from "@/server/services/platforms";
import { getSettings } from "@/server/services/settings";
import { getWorkerLastSeen } from "@/server/services/sync-scheduler";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import type { PlatformSlug } from "@/server/validators/social-account";

/** Accounts and sync state with ready-made labels, for client components. */
export async function loadPlatforms(locale: Locale): Promise<{
  platforms: SerializedPlatform[];
  settings: Settings;
  isWorkerUp: boolean;
}> {
  const [rows, entries, settings, workerLastSeen] = await Promise.all([
    getPlatformsWithAccounts(),
    getManualEntries(),
    getSettings(),
    getWorkerLastSeen(),
  ]);
  const t = getDictionary(locale);
  const { number } = createFormatters(locale);
  const { date, dateTime } = createDateFormatters(locale, settings);
  const now = new Date();
  const isWorkerUp = isWorkerRunning(workerLastSeen, now);

  const platforms = rows.map((platform): SerializedPlatform => {
    const slug = platform.slug as PlatformSlug;
    // Only promise a next sync that will really happen.
    const isScheduled =
      isWorkerUp &&
      settings.autoSyncEnabled &&
      isConnectable(slug) &&
      settings.syncPlatforms.includes(slug);
    return {
      id: platform.id,
      slug,
      name: platform.name,
      // Only whether setup is complete; credentials never leave the server.
      connection: !isConnectable(slug)
        ? "manual"
        : getProviderConfig(slug)
          ? "ready"
          : "setup",
      accounts: platform.accounts.map((account) => ({
        id: account.id,
        displayName: account.displayName,
        handle: account.handle,
        url: account.url,
        connectionStatus: account.connectionStatus,
        isActive: account.isActive,
        lastSyncError: account.lastSyncError,
        lastSyncedLabel: account.lastSyncedAt
          ? dateTime(account.lastSyncedAt)
          : null,
        nextSyncLabel:
          isScheduled &&
          account.nextSyncAt &&
          account.isActive &&
          account.connectionStatus === "CONNECTED"
            ? account.nextSyncAt <= now
              ? t.connections.nextSyncSoon
              : dateTime(account.nextSyncAt)
            : null,
        syncs: account.syncLogs.map((sync) => ({
          id: sync.id,
          isSuccess: sync.status === "SUCCESS",
          trigger: sync.trigger,
          reason: sync.message,
          atLabel: dateTime(sync.startedAt),
        })),
        followers: account.latestFollowers?.followers ?? null,
        entries: (entries.get(account.id) ?? []).map((entry) => ({
          id: entry.id,
          views: entry.views,
          label: [
            entry.followers === null
              ? null
              : `${t.platforms.audienceNames[slug]}: ${number(entry.followers)}`,
            entry.views === null
              ? null
              : `${t.platforms.totalViews}: ${number(entry.views)}`,
          ]
            .filter(Boolean)
            .join(" · "),
          recordedLabel: date(entry.recordedAt),
        })),
        followersLabel: account.latestFollowers
          ? `${number(account.latestFollowers.followers)} · ${date(account.latestFollowers.recordedAt)}`
          : null,
      })),
    };
  });
  return { platforms, settings, isWorkerUp };
}
