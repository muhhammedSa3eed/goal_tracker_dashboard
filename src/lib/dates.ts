export const DEFAULT_TIMEZONE = "Africa/Cairo";

/** 31 Dec 2026, 31/12/2026, or 2026-12-31 (Phase 11). */
export const DATE_FORMATS = ["MEDIUM", "DMY", "YMD"] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

/**
 * Parse a date input (ISO string or Date) into a UTC Date object.
 * Throws if invalid.
 */
export function toUtcDate(input: Date | string): Date {
  const date = input instanceof Date ? new Date(input.getTime()) : new Date(input);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid date value.");
  }
  return date;
}

/** Format the date of an instant in a timezone. */
export function formatDate(
  date: Date,
  locale: string,
  timeZone: string,
  format: DateFormat
): string {
  if (format === "MEDIUM") {
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(date);
  }
  const parts = new Intl.DateTimeFormat(locale, {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: "year" | "month" | "day") =>
    parts.find((part) => part.type === type)?.value ?? "";
  const text =
    format === "DMY"
      ? `${get("day")}/${get("month")}/${get("year")}`
      : `${get("year")}-${get("month")}-${get("day")}`;
  // Isolated left-to-right, so Arabic text around it cannot reorder the parts.
  return `\u2066${text}\u2069`;
}

/** Format the date and time of an instant in a timezone. */
export function formatDateTime(
  date: Date,
  locale: string,
  timeZone: string,
  format: DateFormat
): string {
  const time = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  const separator = locale.startsWith("ar") ? "، " : ", ";
  return `${formatDate(date, locale, timeZone, format)}${separator}${time}`;
}

/**
 * Check that startDate is strictly before or equal to deadline.
 */
export function isValidDateRange(startDate: Date, deadline: Date): boolean {
  return startDate.getTime() <= deadline.getTime();
}

/** HTML date input format (`YYYY-MM-DD`). */
export const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parse a calendar date (no time/timezone) into a UTC-midnight instant.
 * Calendar dates are stored as UTC midnight and read back in UTC so the
 * entered date never shifts across timezones.
 */
export function parseCalendarDate(value: string): Date {
  if (!CALENDAR_DATE_PATTERN.test(value)) {
    throw new Error("Invalid calendar date.");
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error("Invalid calendar date.");
  }
  return date;
}
