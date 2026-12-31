import type { Locale } from "@/i18n/config";

/** Locale-aware formatters for server-rendered labels. */
export function createFormatters(locale: Locale) {
  const dateLocale = locale === "ar" ? "ar-EG-u-ca-gregory" : "en-GB";
  const numberFormatter = new Intl.NumberFormat(dateLocale, {
    maximumFractionDigits: 2,
  });
  // `unit` formatting applies each language's plural rules (e.g. Arabic dual).
  const dayFormatter = new Intl.NumberFormat(dateLocale, {
    style: "unit",
    unit: "day",
    unitDisplay: "long",
  });
  const hourFormatter = new Intl.NumberFormat(dateLocale, {
    style: "unit",
    unit: "hour",
    unitDisplay: "long",
    maximumFractionDigits: 1,
  });
  const compactFormatter = new Intl.NumberFormat(dateLocale, {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const signedFormatter = new Intl.NumberFormat(dateLocale, {
    signDisplay: "exceptZero",
    maximumFractionDigits: 1,
  });
  const shortDateFormatter = new Intl.DateTimeFormat(dateLocale, {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  });
  return {
    dateLocale,
    compact: (value: number) => compactFormatter.format(value),
    signed: (value: number) => signedFormatter.format(value),
    /** Day and month of a calendar date (UTC midnight). */
    shortDate: (day: number) => shortDateFormatter.format(day),
    number: (value: number) => numberFormatter.format(value),
    percent: (value: number) => `${numberFormatter.format(value)}%`,
    days: (count: number) => dayFormatter.format(count),
    hours: (count: number) => hourFormatter.format(count),
  };
}
