import { connection } from "next/server";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { loadPlatforms } from "@/components/platforms/load-platforms";
import { PlatformsManager } from "@/components/platforms/platforms-manager";
import { SyncStatus } from "@/components/platforms/sync-status";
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

  let loaded;
  try {
    loaded = await loadPlatforms(locale);
  } catch {
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription>{t.platforms.loadError}</AlertDescription>
      </Alert>
    );
  }

  const { settings, isWorkerUp } = loaded;
  const serialized = loaded.platforms.filter(
    (platform) => !slug || platform.slug === slug
  );

  return (
    <div className="flex flex-col gap-5">
      <ConnectResult params={params} c={t.connections} />
      {serialized.some(({ accounts }) =>
        accounts.some((account) => account.connectionStatus === "CONNECTED")
      ) ? (
        <SyncStatus
          locale={locale}
          isEnabled={settings.autoSyncEnabled}
          isWorkerRunning={isWorkerUp}
          intervalMinutes={settings.syncIntervalMinutes}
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
