import Link from "next/link";
import { connection } from "next/server";
import { DownloadIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConnectionControls } from "@/components/platforms/connection-controls";
import { loadPlatforms } from "@/components/platforms/load-platforms";
import { SyncStatus } from "@/components/platforms/sync-status";
import {
  AutomationForm,
  FreshOnVisit,
  PreferencesForm,
  StorageForm,
  ThemeField,
} from "@/components/settings/settings-forms";
import { TrackingToggle } from "@/components/settings/tracking-toggle";
import { formatDate, type DateFormat } from "@/lib/dates";
import { createFormatters } from "@/lib/format";
import { THIN_AFTER_OPTIONS } from "@/lib/settings";
import { EXPORT_DATASETS } from "@/server/services/export";
import { countThinnable } from "@/server/services/retention";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription className="text-xs leading-5">
          {description}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  );
}

/** Every timezone the server knows, always including the saved one. */
function timeZoneOptions(current: string) {
  return [
    ...new Set([...Intl.supportedValuesOf("timeZone"), "UTC", current]),
  ].sort();
}

export async function SettingsContent({ locale }: { locale: Locale }) {
  await connection();
  const t = getDictionary(locale);
  const s = t.settings;

  let loaded, removable: number[];
  try {
    loaded = await loadPlatforms(locale);
    const { timezone } = loaded.settings;
    removable = await Promise.all(
      THIN_AFTER_OPTIONS.map((days) => countThinnable(days, timezone))
    );
  } catch {
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription>{s.loadError}</AlertDescription>
      </Alert>
    );
  }

  const { platforms, settings, isWorkerUp } = loaded;
  const { dateLocale, number } = createFormatters(locale);
  const example = (format: DateFormat) =>
    formatDate(new Date(), dateLocale, settings.timezone, format);
  const accounts = platforms.flatMap((platform) =>
    platform.accounts.map((account) => ({ platform, account }))
  );

  return (
    <FreshOnVisit>
      <div className="flex flex-col gap-5">
        <Section title={s.automationTitle} description={s.automationNote}>
          <SyncStatus
            locale={locale}
            isEnabled={settings.autoSyncEnabled}
            isWorkerRunning={isWorkerUp}
            intervalMinutes={settings.syncIntervalMinutes}
          />
          <AutomationForm
            saved={settings}
            s={s}
            platformNames={t.platforms.names}
          />
        </Section>

        <Section title={s.accountsTitle} description={s.accountsNote}>
          {accounts.length === 0 ? (
            <p className="text-xs leading-5 text-muted-foreground">
              {s.noAccounts}{" "}
              <Link
                href={`/${locale}/platforms`}
                className="font-medium text-foreground underline underline-offset-4"
              >
                {t.platforms.addAccount}
              </Link>
            </p>
          ) : (
            <ul className="flex flex-col divide-y rounded-lg border">
              {accounts.map(({ platform, account }) => (
                <li
                  key={account.id}
                  className="flex flex-col gap-2.5 px-3.5 py-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium break-words">
                      {account.displayName}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {t.platforms.names[platform.slug]}
                    </span>
                    <Badge
                      variant={
                        account.connectionStatus === "CONNECTED"
                          ? "default"
                          : account.connectionStatus === "ERROR"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {account.connectionStatus === "CONNECTED"
                        ? t.platforms.statusConnected
                        : account.connectionStatus === "ERROR"
                          ? t.platforms.statusError
                          : t.platforms.statusManual}
                    </Badge>
                  </div>
                  <p className="flex flex-wrap gap-x-3 text-xs leading-5 text-muted-foreground">
                    <span>
                      {t.platforms.lastSync}:{" "}
                      {account.lastSyncedLabel ?? t.platforms.neverSynced}
                    </span>
                    {account.nextSyncLabel ? (
                      <span>
                        {t.connections.nextSync}: {account.nextSyncLabel}
                      </span>
                    ) : null}
                  </p>
                  <TrackingToggle
                    accountId={account.id}
                    accountName={account.displayName}
                    isActive={account.isActive}
                    label={s.trackAccount}
                    p={t.platforms}
                  />
                  {platform.connection === "manual" ? null : (
                    <ConnectionControls
                      account={account}
                      isReady={platform.connection === "ready"}
                      locale={locale}
                      c={t.connections}
                      cancelLabel={t.platforms.cancel}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={s.preferencesTitle} description={s.preferencesNote}>
          <div className="grid gap-4 sm:grid-cols-2">
            <ThemeField s={s} labels={t.theme} />
          </div>
          <PreferencesForm
            saved={settings}
            s={s}
            platformNames={t.platforms.names}
            allPlatformsLabel={t.goals.allPlatforms}
            periodLabels={t.analytics.periods}
            timeZones={timeZoneOptions(settings.timezone)}
            dateExamples={{
              MEDIUM: example("MEDIUM"),
              DMY: example("DMY"),
              YMD: example("YMD"),
            }}
          />
        </Section>

        <Section title={s.dataTitle} description={s.dataNote}>
          <StorageForm
            saved={settings}
            s={s}
            removableLabels={Object.fromEntries(
              THIN_AFTER_OPTIONS.map((days, index) => [
                days,
                s.removable.replace("{count}", number(removable[index])),
              ])
            )}
          />
          <div className="flex flex-col gap-2 border-t pt-4">
            <h3 className="text-sm font-medium">{s.exportTitle}</h3>
            <p className="text-xs leading-5 text-muted-foreground">
              {s.exportNote}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {/* Plain links: a download must never be prefetched. */}
              <Button
                size="sm"
                nativeButton={false}
                render={<a href="/api/export?format=json" download />}
              >
                <DownloadIcon />
                {s.exportJson}
              </Button>
              {EXPORT_DATASETS.map((dataset) => (
                <Button
                  key={dataset}
                  size="sm"
                  variant="outline"
                  nativeButton={false}
                  render={
                    <a
                      href={`/api/export?format=csv&dataset=${dataset}`}
                      download
                    />
                  }
                >
                  {s.datasets[dataset]} (CSV)
                </Button>
              ))}
            </div>
          </div>
        </Section>
      </div>
    </FreshOnVisit>
  );
}
