import type { Metadata } from "next";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { SignalMark } from "@/components/shared/signal-mark";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { LoginForm } from "./login-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(resolveLocale(locale)).login.title };
}

/**
 * The only authentication screen: sign in with the existing account.
 * There is no sign-up, password reset, or social login (login only).
 */
export default async function LoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const activeLocale = resolveLocale(locale);
  const t = getDictionary(activeLocale);

  return (
    <div className="relative isolate flex flex-1 flex-col">
      <div aria-hidden="true" className="app-grid" />

      <header className="relative z-10 flex items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sidebar text-sidebar-foreground shadow-sm ring-1 ring-sidebar-border">
            <SignalMark className="size-5" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-sm font-semibold">{t.brand.name}</span>
            <span className="text-xs text-muted-foreground">
              {t.brand.tagline}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-1">
          <LanguageSwitcher
            locale={activeLocale}
            switchTo={t.language.switchTo}
            switchLabel={t.language.switchLabel}
          />
          <ThemeSwitcher labels={t.theme} />
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-sm">
          <Card className="gap-5 border-0 py-6 shadow-xl ring-1 ring-foreground/10">
            <CardHeader className="gap-1.5 px-6">
              <span className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                {t.brand.name} · {t.login.title}
              </span>
              <h1 className="font-heading text-xl leading-tight font-semibold text-balance">
                {t.login.heading}
              </h1>
              <CardDescription className="leading-6">
                {t.login.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-6">
              <LoginForm locale={activeLocale} labels={t.login} />
            </CardContent>
          </Card>
          <p className="mt-4 text-center text-xs leading-5 text-muted-foreground text-balance">
            {t.login.privateNote}
          </p>
        </div>
      </main>

      <footer className="relative z-10 px-4 pb-5 text-center font-mono text-[11px] text-muted-foreground sm:px-6">
        {t.login.footer}
      </footer>
    </div>
  );
}
