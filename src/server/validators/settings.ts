import { z } from "zod";
import { ANALYTICS_PERIODS } from "@/lib/analytics";
import { DATE_FORMATS } from "@/lib/dates";
import { CONNECTABLE_PLATFORMS } from "@/lib/platform-metrics";
import {
  isValidTimeZone,
  MAX_INTERVAL_HOURS,
  MAX_RETRY_ATTEMPTS,
  MIN_INTERVAL_HOURS,
  THIN_AFTER_OPTIONS,
} from "@/lib/settings";
import { platformSlugSchema } from "@/server/validators/social-account";

/** One schema per section of the Settings page, each saved on its own. */
export const automationSettingsSchema = z.object({
  autoSyncEnabled: z.boolean(),
  intervalHours: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() !== "" ? Number(value) : value,
    z.number().int().min(MIN_INTERVAL_HOURS).max(MAX_INTERVAL_HOURS)
  ),
  syncPlatforms: z
    .array(z.enum(CONNECTABLE_PLATFORMS))
    .transform((platforms) => [...new Set(platforms)]),
  autoRetryEnabled: z.boolean(),
  retryAttempts: z.number().int().min(1).max(MAX_RETRY_ATTEMPTS),
});

export const preferenceSettingsSchema = z.object({
  defaultPlatform: platformSlugSchema.nullable(),
  defaultPeriod: z.enum(ANALYTICS_PERIODS),
  timezone: z.string().max(64).refine(isValidTimeZone, "Unknown timezone."),
  dateFormat: z.enum(DATE_FORMATS),
});

export const storageSettingsSchema = z.object({
  thinAfterDays: z.union(THIN_AFTER_OPTIONS.map((days) => z.literal(days))).nullable(),
});
