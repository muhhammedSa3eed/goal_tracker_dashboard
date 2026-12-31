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
  return {
    dateLocale,
    number: (value: number) => numberFormatter.format(value),
    percent: (value: number) => `${numberFormatter.format(value)}%`,
    days: (count: number) => dayFormatter.format(count),
  };
}
