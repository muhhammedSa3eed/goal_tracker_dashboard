import {
  ANALYTICS_PERIODS,
  DEFAULT_PERIOD,
  type AnalyticsPeriod,
} from "@/lib/analytics";
import { DATE_FORMATS, DEFAULT_TIMEZONE, type DateFormat } from "@/lib/dates";
import {
  CONNECTABLE_PLATFORMS,
  type ConnectablePlatform,
} from "@/lib/platform-metrics";
import {
  DEFAULT_SYNC_INTERVAL_MINUTES,
  MIN_SYNC_INTERVAL_MINUTES,
  RETRY_DELAYS_MINUTES,
} from "@/lib/sync-schedule";
import { PLATFORM_SLUGS, type PlatformSlug } from "@/server/validators/social-account";

/** Settings as the app uses them (Phase 11). */
export type Settings = {
  autoSyncEnabled: boolean;
  syncIntervalMinutes: number;
  /** Platforms the worker syncs; "Sync now" always works. */
  syncPlatforms: ConnectablePlatform[];
  autoRetryEnabled: boolean;
  retryAttempts: number;
  /** Shown first on the overview and analytics; null means all platforms. */
  defaultPlatform: PlatformSlug | null;
  defaultPeriod: AnalyticsPeriod;
  timezone: string;
  dateFormat: DateFormat;
  /** Keep one synced entry per day beyond this age; null keeps everything. */
  thinAfterDays: number | null;
};

export const MIN_INTERVAL_HOURS = MIN_SYNC_INTERVAL_MINUTES / 60;
export const MAX_INTERVAL_HOURS = 168;
export const MAX_RETRY_ATTEMPTS = RETRY_DELAYS_MINUTES.length;
export const THIN_AFTER_OPTIONS = [30, 90, 365] as const;

/** Same values as the database defaults, used until anything is saved. */
export const DEFAULT_SETTINGS: Settings = {
  autoSyncEnabled: true,
  syncIntervalMinutes: DEFAULT_SYNC_INTERVAL_MINUTES,
  syncPlatforms: [...CONNECTABLE_PLATFORMS],
  autoRetryEnabled: true,
  retryAttempts: MAX_RETRY_ATTEMPTS,
  defaultPlatform: null,
  defaultPeriod: DEFAULT_PERIOD,
  timezone: DEFAULT_TIMEZONE,
  dateFormat: "MEDIUM",
  thinAfterDays: null,
};

export function isValidTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const pick = <T extends string>(options: readonly T[], value: unknown) =>
  options.find((option) => option === value);

/** Turn a stored row into usable settings; bad values fall back to defaults. */
export function toSettings(
  row: { [Key in keyof Settings]: unknown } | null
): Settings {
  if (!row) return DEFAULT_SETTINGS;
  const d = DEFAULT_SETTINGS;
  const platforms = Array.isArray(row.syncPlatforms) ? row.syncPlatforms : [];
  return {
    autoSyncEnabled: Boolean(row.autoSyncEnabled),
    syncIntervalMinutes: Math.max(
      MIN_SYNC_INTERVAL_MINUTES,
      Number(row.syncIntervalMinutes)
    ),
    syncPlatforms: CONNECTABLE_PLATFORMS.filter((p) => platforms.includes(p)),
    autoRetryEnabled: Boolean(row.autoRetryEnabled),
    retryAttempts: Math.min(
      MAX_RETRY_ATTEMPTS,
      Math.max(1, Number(row.retryAttempts))
    ),
    defaultPlatform: pick(PLATFORM_SLUGS, row.defaultPlatform) ?? null,
    defaultPeriod: pick(ANALYTICS_PERIODS, row.defaultPeriod) ?? d.defaultPeriod,
    timezone:
      typeof row.timezone === "string" && isValidTimeZone(row.timezone)
        ? row.timezone
        : d.timezone,
    dateFormat: pick(DATE_FORMATS, row.dateFormat) ?? d.dateFormat,
    thinAfterDays:
      THIN_AFTER_OPTIONS.find((days) => days === row.thinAfterDays) ?? null,
  };
}

/**
 * The platform a page shows. A link can ask for "all" explicitly, which
 * matters once another platform is saved as the default.
 */
export function platformFromParam(
  param: unknown,
  defaultPlatform: PlatformSlug | null
): PlatformSlug | null {
  if (param === "all") return null;
  return pick(PLATFORM_SLUGS, param) ?? defaultPlatform;
}
