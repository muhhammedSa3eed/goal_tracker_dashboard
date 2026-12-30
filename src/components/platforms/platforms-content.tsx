import { connection } from "next/server";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PlatformsManager, type SerializedPlatform } from "@/components/platforms/platforms-manager";
import { getPlatformsWithAccounts } from "@/server/services/platforms";
import { formatInTimezone } from "@/lib/dates";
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

  let platforms;
  try {
    platforms = await getPlatformsWithAccounts();
  } catch {
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription>{t.platforms.loadError}</AlertDescription>
      </Alert>
    );
  }

  const dateLocale = locale === "ar" ? "ar-EG-u-ca-gregory" : "en-GB";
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
          ? formatInTimezone(account.lastSyncedAt, dateLocale)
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
