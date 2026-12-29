export const locales = ["ar", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "ar";

/** Cookie remembering the last locale the user picked (read by the proxy for `/`). */
export const LOCALE_COOKIE = "NEXT_LOCALE";

export const localeDirection: Record<Locale, "rtl" | "ltr"> = {
  ar: "rtl",
  en: "ltr",
};

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/** Safely narrow an arbitrary string to a supported locale. */
export function resolveLocale(value: string | undefined): Locale {
  return value && isLocale(value) ? value : defaultLocale;
}

export function getDirection(locale: Locale): "rtl" | "ltr" {
  return localeDirection[locale];
}
