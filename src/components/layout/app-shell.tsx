"use client";

import type { ReactNode } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getDictionary } from "@/i18n/get-dictionary";
import { getDirection, type Locale } from "@/i18n/config";

/**
 * The authenticated dashboard shell: sidebar (the console), inset workspace,
 * dot-grid backdrop, and header. Used by the `(app)` layout and by the
 * localized error / not-found views so they stay inside the same frame.
 */
export function AppShell({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const t = getDictionary(locale);
  const direction = getDirection(locale);

  return (
    <SidebarProvider dir={direction} className="flex-1">
      <AppSidebar
        locale={locale}
        brand={t.brand}
        nav={t.nav}
        footer={t.footer}
      />
      <SidebarInset className="relative isolate min-w-0">
        <div aria-hidden="true" className="app-grid" />
        <AppHeader
          locale={locale}
          brandName={t.brand.name}
          nav={t.nav}
          theme={t.theme}
          language={t.language}
          account={t.account}
        />
        <div className="relative z-10 flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
