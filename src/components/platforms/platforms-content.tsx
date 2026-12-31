import { connection } from "next/server";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PlatformsManager, type SerializedPlatform } from "@/components/platforms/platforms-manager";
import {
  getManualEntries,
  getPlatformsWithAccounts,
} from "@/server/services/platforms";
import { getAppTimezone, getSyncSettings } from "@/server/services/settings";
import { formatDateTime, formatInTimezone } from "@/lib/dates";
import { isWorkerRunning } from "@/lib/sync-schedule";
import { SyncStatus } from "@/components/platforms/sync-status";
import { getWorkerLastSeen } from "@/server/services/sync-scheduler";
import { isConnectable } from "@/lib/platform-metrics";
import { getProviderConfig } from "@/server/integrations";
import { createFormatters } from "@/lib/format";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import type { PlatformSlug } from "@/server/validators/social-account";

/** Outcome of a sign-in, carried back by the callback in the URL. */
function ConnectResult({
  params,
  c,
}: {
  params: Record<string, string | string[] | undefined> | undefined;
  c: Dictionary["connections"];
}) {
  const code = params?.connect;
  if (typeof code !== "string") return null;
  const isConnected = code === "connected";
  const messages: Record<string, string> = c.results;
  const message = Object.hasOwn(messages, code)
    ? messages[code]
    : c.results.UNEXPECTED;
  // Shown only if it looks like a handle: anyone can edit the URL.
  const found =
    typeof params?.found === "string" &&
    /^[\p{L}\p{M}\p{N}._·-]{1,60}$/u.test(params.found)
      ? params.found
      : null;
  return (
    <Alert
      variant={isConnected ? "default" : "destructive"}
      role={isConnected ? "status" : "alert"}
    >
      <AlertDescription>
        {message}
        {code === "WRONG_ACCOUNT" && found ? (
          <>
            {" "}
            <bdi>@{found}</bdi>
          </>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}

/**
 * Dynamic, request-time data region. `connection()` opts this subtree out of
 * prerendering; the surrounding <Suspense> keeps the page shell instant.
 */
export async function PlatformsContent({
  locale,
  slug,
  searchParams,
}: {
  locale: Locale;
  slug?: PlatformSlug;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const params = await searchParams;
  const t = getDictionary(locale);

  let platforms, entries, timeZone: string, syncSettings, workerLastSeen;
  try {
    [platforms, entries, timeZone, syncSettings, workerLastSeen] =
      await Promise.all([
      getPlatformsWithAccounts(),
      getManualEntries(),
      getAppTimezone(),
      getSyncSettings(),
      getWorkerLastSeen(),
    ]);
  } catch {
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription>{t.platforms.loadError}</AlertDescription>
      </Alert>
    );
  }

  const { dateLocale, number } = createFormatters(locale);
  const now = new Date();
  const isWorkerUp = isWorkerRunning(workerLastSeen, now);
  // Only promise a next sync that will really happen.
  const nextSyncLabel = (nextSyncAt: Date) =>
    !isWorkerUp || !syncSettings.isEnabled
      ? null
      : nextSyncAt <= now
        ? t.connections.nextSyncSoon
        : formatDateTime(nextSyncAt, dateLocale, timeZone);
  const serialized: SerializedPlatform[] = platforms
    .filter((platform) => !slug || platform.slug === slug)
    .map((platform) => ({
      id: platform.id,
      slug: platform.slug as PlatformSlug,
      name: platform.name,
      // Only whether setup is complete; credentials never leave the server.
      connection: !isConnectable(platform.slug)
        ? "manual"
        : getProviderConfig(platform.slug)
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
          ? formatDateTime(account.lastSyncedAt, dateLocale, timeZone)
          : null,
        nextSyncLabel:
          account.nextSyncAt &&
          account.isActive &&
          account.connectionStatus === "CONNECTED"
            ? nextSyncLabel(account.nextSyncAt)
            : null,
        syncs: account.syncLogs.map((sync) => ({
          id: sync.id,
          isSuccess: sync.status === "SUCCESS",
          trigger: sync.trigger,
          reason: sync.message,
          atLabel: formatDateTime(sync.startedAt, dateLocale, timeZone),
        })),
        followers: account.latestFollowers?.followers ?? null,
        entries: (entries.get(account.id) ?? []).map((entry) => ({
          id: entry.id,
          views: entry.views,
          label: [
            entry.followers === null
              ? null
              : `${t.platforms.audienceNames[platform.slug as PlatformSlug]}: ${number(entry.followers)}`,
            entry.views === null
              ? null
              : `${t.platforms.totalViews}: ${number(entry.views)}`,
          ]
            .filter(Boolean)
            .join(" · "),
          recordedLabel: formatInTimezone(entry.recordedAt, dateLocale, timeZone),
        })),
        followersLabel: account.latestFollowers
          ? `${number(account.latestFollowers.followers)} · ${formatInTimezone(account.latestFollowers.recordedAt, dateLocale, timeZone)}`
          : null,
      })),
    }));

  return (
    <div className="flex flex-col gap-5">
      <ConnectResult params={params} c={t.connections} />
      {serialized.some(({ accounts }) =>
        accounts.some((account) => account.connectionStatus === "CONNECTED")
      ) ? (
        <SyncStatus
          locale={locale}
          isEnabled={syncSettings.isEnabled}
          isWorkerRunning={isWorkerUp}
          intervalMinutes={syncSettings.intervalMinutes}
        />
      ) : null}
      <PlatformsManager
        locale={locale}
        platforms={serialized}
        detailMode={Boolean(slug)}
      />
    </div>
  );
}
