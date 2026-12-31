"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "@/components/layout/theme-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMounted } from "@/hooks/use-mounted";
import type { ActionResult } from "@/lib/errors";
import {
  MAX_INTERVAL_HOURS,
  MAX_RETRY_ATTEMPTS,
  MIN_INTERVAL_HOURS,
  THIN_AFTER_OPTIONS,
  type Settings,
} from "@/lib/settings";
import { ANALYTICS_PERIODS } from "@/lib/analytics";
import { DATE_FORMATS, type DateFormat } from "@/lib/dates";
import { CONNECTABLE_PLATFORMS } from "@/lib/platform-metrics";
import { isTheme, THEME_VALUES } from "@/lib/theme";
import {
  saveAutomationSettingsAction,
  savePreferenceSettingsAction,
  saveStorageSettingsAction,
} from "@/server/actions/settings";
import { PLATFORM_SLUGS } from "@/server/validators/social-account";
import type { Dictionary } from "@/i18n/dictionaries/en";

const SELECT_CLASS =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30";
const OPTION_CLASS = "bg-popover text-popover-foreground";

type Strings = Dictionary["settings"];

/**
 * Next.js keeps this page's state while it is hidden. Opening Settings from a
 * link starts again from the saved values.
 */
export function FreshOnVisit({ children }: { children: React.ReactNode }) {
  const { bfcacheId } = useRouter();
  return <React.Fragment key={bfcacheId}>{children}</React.Fragment>;
}

function useSave() {
  const router = useRouter();
  const [status, setStatus] = React.useState<"saved" | "failed" | null>(null);
  const [isPending, startTransition] = React.useTransition();
  function save(action: () => Promise<ActionResult<null>>) {
    setStatus(null);
    startTransition(async () => {
      let isSaved = false;
      try {
        isSaved = (await action()).ok;
      } catch {
        // Offline, or signed out meanwhile: nothing was saved.
      }
      setStatus(isSaved ? "saved" : "failed");
      if (isSaved) router.refresh();
    });
  }
  return { status, isPending, save, clear: () => setStatus(null) };
}

function SaveRow({
  status,
  isPending,
  s,
}: {
  status: "saved" | "failed" | null;
  isPending: boolean;
  s: Strings;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="submit" disabled={isPending}>
        {isPending ? s.saving : s.save}
      </Button>
      {status === "saved" ? (
        <p role="status" className="text-xs font-medium text-foreground">
          {s.saved}
        </p>
      ) : null}
      {status === "failed" ? (
        <Alert variant="destructive" role="alert" className="w-fit">
          <AlertDescription>{s.saveFailed}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}

function Field({
  id,
  label,
  note,
  children,
}: {
  id: string;
  label: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium">
        {label}
      </label>
      {children}
      {note ? (
        <p id={`${id}-note`} className="text-xs leading-5 text-muted-foreground">
          {note}
        </p>
      ) : null}
    </div>
  );
}

function Check({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex w-fit items-center gap-2 text-sm">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-primary"
      />
      {label}
    </label>
  );
}

export function AutomationForm({
  saved,
  s,
  platformNames,
}: {
  saved: Settings;
  s: Strings;
  platformNames: Dictionary["platforms"]["names"];
}) {
  const [values, setValues] = React.useState({
    autoSyncEnabled: saved.autoSyncEnabled,
    intervalHours: String(saved.syncIntervalMinutes / 60),
    syncPlatforms: saved.syncPlatforms,
    autoRetryEnabled: saved.autoRetryEnabled,
    retryAttempts: saved.retryAttempts,
  });
  const { status, isPending, save, clear } = useSave();
  function update(next: Partial<typeof values>) {
    clear();
    setValues((current) => ({ ...current, ...next }));
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save(() => saveAutomationSettingsAction(values));
      }}
    >
      <Check
        id="auto-sync"
        label={s.autoSync}
        checked={values.autoSyncEnabled}
        onChange={(autoSyncEnabled) => update({ autoSyncEnabled })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="interval" label={s.interval} note={s.intervalNote}>
          <Input
            id="interval"
            type="number"
            inputMode="numeric"
            min={MIN_INTERVAL_HOURS}
            max={MAX_INTERVAL_HOURS}
            step={1}
            required
            aria-describedby="interval-note"
            value={values.intervalHours}
            onChange={(event) => update({ intervalHours: event.target.value })}
          />
        </Field>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-xs font-medium">{s.syncPlatforms}</legend>
          {CONNECTABLE_PLATFORMS.map((slug) => (
            <Check
              key={slug}
              id={`sync-${slug}`}
              label={platformNames[slug]}
              checked={values.syncPlatforms.includes(slug)}
              onChange={(checked) =>
                update({
                  syncPlatforms: CONNECTABLE_PLATFORMS.filter((other) =>
                    other === slug
                      ? checked
                      : values.syncPlatforms.includes(other)
                  ),
                })
              }
            />
          ))}
          <p className="text-xs leading-5 text-muted-foreground">
            {s.syncPlatformsNote}
          </p>
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <Check
            id="auto-retry"
            label={s.autoRetry}
            checked={values.autoRetryEnabled}
            onChange={(autoRetryEnabled) => update({ autoRetryEnabled })}
          />
          <p className="text-xs leading-5 text-muted-foreground">
            {s.autoRetryNote}
          </p>
        </div>
        <Field id="retries" label={s.retryAttempts}>
          <select
            id="retries"
            className={SELECT_CLASS}
            disabled={!values.autoRetryEnabled}
            value={values.retryAttempts}
            onChange={(event) =>
              update({ retryAttempts: Number(event.target.value) })
            }
          >
            {Array.from({ length: MAX_RETRY_ATTEMPTS }, (_, index) => (
              <option key={index} value={index + 1} className={OPTION_CLASS}>
                {index + 1}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <SaveRow status={status} isPending={isPending} s={s} />
    </form>
  );
}

/** Applied at once and kept in this browser, unlike the saved settings. */
export function ThemeField({ s, labels }: { s: Strings; labels: Dictionary["theme"] }) {
  const { theme, setTheme } = useTheme();
  const isMounted = useMounted();
  return (
    <Field id="theme" label={labels.label} note={s.themeNote}>
      <select
        id="theme"
        className={SELECT_CLASS}
        value={isMounted ? theme : "system"}
        onChange={(event) => {
          if (isTheme(event.target.value)) setTheme(event.target.value);
        }}
      >
        {THEME_VALUES.map((value) => (
          <option key={value} value={value} className={OPTION_CLASS}>
            {labels[value]}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function PreferencesForm({
  saved,
  s,
  platformNames,
  allPlatformsLabel,
  periodLabels,
  timeZones,
  dateExamples,
}: {
  saved: Settings;
  s: Strings;
  platformNames: Dictionary["platforms"]["names"];
  allPlatformsLabel: string;
  periodLabels: Dictionary["analytics"]["periods"];
  timeZones: string[];
  /** Today, written in each format. */
  dateExamples: Record<DateFormat, string>;
}) {
  const [values, setValues] = React.useState({
    defaultPlatform: saved.defaultPlatform,
    defaultPeriod: saved.defaultPeriod,
    timezone: saved.timezone,
    dateFormat: saved.dateFormat,
  });
  const { status, isPending, save, clear } = useSave();
  function update(next: Partial<typeof values>) {
    clear();
    setValues((current) => ({ ...current, ...next }));
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save(() => savePreferenceSettingsAction(values));
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="default-platform"
          label={s.defaultPlatform}
          note={s.defaultPlatformNote}
        >
          <select
            id="default-platform"
            className={SELECT_CLASS}
            value={values.defaultPlatform ?? ""}
            onChange={(event) =>
              update({
                defaultPlatform:
                  PLATFORM_SLUGS.find((slug) => slug === event.target.value) ??
                  null,
              })
            }
          >
            <option value="" className={OPTION_CLASS}>
              {allPlatformsLabel}
            </option>
            {PLATFORM_SLUGS.map((slug) => (
              <option key={slug} value={slug} className={OPTION_CLASS}>
                {platformNames[slug]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="default-period"
          label={s.defaultPeriod}
          note={s.defaultPeriodNote}
        >
          <select
            id="default-period"
            className={SELECT_CLASS}
            value={values.defaultPeriod}
            onChange={(event) =>
              update({
                defaultPeriod:
                  ANALYTICS_PERIODS.find(
                    (period) => period === event.target.value
                  ) ?? values.defaultPeriod,
              })
            }
          >
            {ANALYTICS_PERIODS.map((period) => (
              <option key={period} value={period} className={OPTION_CLASS}>
                {periodLabels[period]}
              </option>
            ))}
          </select>
        </Field>
        <Field id="timezone" label={s.timezone} note={s.timezoneNote}>
          <select
            id="timezone"
            dir="ltr"
            className={SELECT_CLASS}
            value={values.timezone}
            onChange={(event) => update({ timezone: event.target.value })}
          >
            {timeZones.map((zone) => (
              <option key={zone} value={zone} className={OPTION_CLASS}>
                {zone}
              </option>
            ))}
          </select>
        </Field>
        <Field id="date-format" label={s.dateFormat}>
          <select
            id="date-format"
            className={SELECT_CLASS}
            value={values.dateFormat}
            onChange={(event) =>
              update({
                dateFormat:
                  DATE_FORMATS.find((format) => format === event.target.value) ??
                  values.dateFormat,
              })
            }
          >
            {DATE_FORMATS.map((format) => (
              <option key={format} value={format} className={OPTION_CLASS}>
                {dateExamples[format]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <SaveRow status={status} isPending={isPending} s={s} />
    </form>
  );
}

export function StorageForm({
  saved,
  s,
  removableLabels,
}: {
  saved: Settings;
  s: Strings;
  /** How many entries each choice would remove now, by number of days. */
  removableLabels: Record<number, string>;
}) {
  const [thinAfterDays, setThinAfterDays] = React.useState(saved.thinAfterDays);
  const { status, isPending, save, clear } = useSave();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save(() => saveStorageSettingsAction({ thinAfterDays }));
      }}
    >
      <div className="max-w-xl">
        <Field id="thin-after" label={s.thinning} note={s.thinningNote}>
          <select
            id="thin-after"
            className={SELECT_CLASS}
            value={thinAfterDays ?? ""}
            onChange={(event) => {
              clear();
              setThinAfterDays(
                THIN_AFTER_OPTIONS.find(
                  (days) => String(days) === event.target.value
                ) ?? null
              );
            }}
          >
            <option value="" className={OPTION_CLASS}>
              {s.keepEverything}
            </option>
            {THIN_AFTER_OPTIONS.map((days) => (
              <option key={days} value={days} className={OPTION_CLASS}>
                {s.thinOptions[days]}
              </option>
            ))}
          </select>
        </Field>
        {thinAfterDays !== null ? (
          <p className="mt-1.5 text-xs font-medium leading-5">
            {removableLabels[thinAfterDays]}
          </p>
        ) : null}
      </div>
      <SaveRow status={status} isPending={isPending} s={s} />
    </form>
  );
}
