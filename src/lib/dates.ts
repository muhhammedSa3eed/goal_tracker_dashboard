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

/**
 * Check that startDate is strictly before or equal to deadline.
 */
export function isValidDateRange(startDate: Date, deadline: Date): boolean {
  return startDate.getTime() <= deadline.getTime();
}
