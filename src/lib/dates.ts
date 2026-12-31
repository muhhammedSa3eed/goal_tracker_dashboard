export const DEFAULT_TIMEZONE = "Africa/Cairo";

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

/**
 * Format a Date for display in the configured timezone.
 */
export function formatInTimezone(
  date: Date | string,
  locale: string = "en",
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const d = toUtcDate(date);
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

/** Date and time of an instant in the configured timezone. */
export function formatDateTime(
  date: Date,
  locale: string,
  timeZone: string
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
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

/** Format a stored calendar date (UTC midnight) without date shifting. */
export function formatCalendarDate(
  date: Date | string,
  locale: string = "en"
): string {
  const d = toUtcDate(date);
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}
