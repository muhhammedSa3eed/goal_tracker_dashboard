import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { resolveLocale } from "@/i18n/config";

/**
 * Authenticated dashboard area. Access is enforced by `src/proxy.ts`, which
 * validates the Better Auth session for every localized page request and
 * redirects unauthenticated visitors to `/{locale}/login`.
 */
export default async function AppLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <AppShell locale={resolveLocale(locale)}>{children}</AppShell>;
}
