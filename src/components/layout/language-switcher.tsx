"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LanguagesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LOCALE_COOKIE, type Locale } from "@/i18n/config";

type LanguageSwitcherProps = {
  locale: Locale;
  /** Name of the other language, written in that language (e.g. "English"). */
  switchTo: string;
  /** Accessible label describing the action (e.g. "Switch to English"). */
  switchLabel: string;
};

export function LanguageSwitcher({
  locale,
  switchTo,
  switchLabel,
}: LanguageSwitcherProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleSwitch() {
    const nextLocale: Locale = locale === "ar" ? "en" : "ar";
    const segments = pathname.split("/");
    segments[1] = nextLocale;
    // Keep the query so filters survive the switch.
    const nextPath =
      (segments.join("/") || `/${nextLocale}`) + window.location.search;

    // Remember the choice so `/` redirects to the same language next time.
    document.cookie = `${LOCALE_COOKIE}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    startTransition(() => {
      router.push(nextPath);
    });
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleSwitch}
      disabled={isPending}
      aria-label={switchLabel}
      title={switchLabel}
      className="px-2"
    >
      <LanguagesIcon data-icon="inline-start" />
      <span className="hidden sm:inline">{switchTo}</span>
    </Button>
  );
}
