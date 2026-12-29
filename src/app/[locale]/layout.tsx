import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  IBM_Plex_Sans_Arabic,
} from "next/font/google";
import "../globals.css";
import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  getDirection,
  isLocale,
  locales,
  type Locale,
} from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = getDictionary(isLocale(locale) ? locale : "ar");
  return {
    title: {
      default: t.meta.title,
      template: `%s | ${t.meta.title}`,
    },
    description: t.meta.description,
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }

  const activeLocale: Locale = locale;
  const t = getDictionary(activeLocale);
  const direction = getDirection(activeLocale);

  return (
    <html
      lang={activeLocale}
      dir={direction}
      suppressHydrationWarning
      className={`${plexArabic.variable} ${plexSans.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          <TooltipProvider delay={150}>
            <SidebarProvider dir={direction} className="flex-1">
              <AppSidebar
                locale={activeLocale}
                brand={t.brand}
                nav={t.nav}
                footer={t.footer}
              />
              <SidebarInset className="relative isolate min-w-0">
                <div aria-hidden="true" className="app-grid" />
                <AppHeader
                  locale={activeLocale}
                  brandName={t.brand.name}
                  nav={t.nav}
                  theme={t.theme}
                  language={t.language}
                />
                <div className="relative z-10 flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
                  {children}
                </div>
              </SidebarInset>
            </SidebarProvider>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
