"use client";

import { usePathname } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { AccountMenu } from "@/components/layout/account-menu";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";

const SECTION_SEGMENTS = ["platforms", "goals", "analytics", "settings"] as const;

type AppHeaderProps = {
  locale: Locale;
  brandName: string;
  nav: Dictionary["nav"];
  theme: Dictionary["theme"];
  language: Dictionary["language"];
  account: Dictionary["account"];
};

export function AppHeader({
  locale,
  brandName,
  nav,
  theme,
  language,
  account,
}: AppHeaderProps) {
  const pathname = usePathname();
  const base = `/${locale}`;
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : "";

  let sectionLabel: string | null = null;
  if (rest === "" || rest === "/") {
    sectionLabel = nav.overview;
  } else {
    const segment = rest.split("/")[1];
    if (
      segment &&
      (SECTION_SEGMENTS as readonly string[]).includes(segment)
    ) {
      sectionLabel = nav[segment as (typeof SECTION_SEGMENTS)[number]];
    }
  }

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border/70 bg-background/80 px-3 backdrop-blur-md sm:px-5">
      <SidebarTrigger label={nav.toggleSidebar} className="-ms-1" />
      <Separator orientation="vertical" className="mx-1 h-4" />
      <span className="truncate text-sm font-medium text-muted-foreground">
        {sectionLabel ?? brandName}
      </span>

      <div className="ms-auto flex items-center gap-1">
        <LanguageSwitcher
          locale={locale}
          switchTo={language.switchTo}
          switchLabel={language.switchLabel}
        />
        <ThemeSwitcher labels={theme} />
        <AccountMenu locale={locale} labels={account} />
      </div>
    </header>
  );
}
