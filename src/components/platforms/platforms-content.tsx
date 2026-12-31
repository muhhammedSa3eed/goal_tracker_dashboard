import { connection } from "next/server";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PlatformsManager, type SerializedPlatform } from "@/components/platforms/platforms-manager";
import {
  getManualEntries,
  getPlatformsWithAccounts,
} from "@/server/services/platforms";
import { getAppTimezone } from "@/server/services/settings";
import { formatInTimezone } from "@/lib/dates";
import { createFormatters } from "@/lib/format";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";
import type { PlatformSlug } from "@/server/validators/social-account";

/**
 * Dynamic, request-time data region. `connection()` opts this subtree out of
 * prerendering; the surrounding <Suspense> keeps the page shell instant.
 */
export async function PlatformsContent({
  locale,
  slug,
}: {
  locale: Locale;
  slug?: PlatformSlug;
}) {
  await connection();
  const t = getDictionary(locale);

  let platforms, entries, timeZone: string;
  try {
    [platforms, entries, timeZone] = await Promise.all([
      getPlatformsWithAccounts(),
      getManualEntries(),
      getAppTimezone(),
    ]);
  } catch {
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription>{t.platforms.loadError}</AlertDescription>
      </Alert>
    );
  }

  const { dateLocale, number } = createFormatters(locale);
  const serialized: SerializedPlatform[] = platforms
    .filter((platform) => !slug || platform.slug === slug)
    .map((platform) => ({
      id: platform.id,
      slug: platform.slug as PlatformSlug,
      name: platform.name,
      accounts: platform.accounts.map((account) => ({
        id: account.id,
        displayName: account.displayName,
        handle: account.handle,
        url: account.url,
        connectionStatus: account.connectionStatus,
        isActive: account.isActive,
        lastSyncedLabel: account.lastSyncedAt
          ? formatInTimezone(account.lastSyncedAt, dateLocale, timeZone)
          : null,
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
    <PlatformsManager
      locale={locale}
      platforms={serialized}
      detailMode={Boolean(slug)}
    />
  );
}
