import { Suspense } from "react";
import type { Metadata } from "next";
import { AnalyticsContent } from "@/components/analytics/analytics-content";
import { AnalyticsSkeleton } from "@/components/analytics/analytics-skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/analytics">): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: getDictionary(resolveLocale(locale)).pages.analytics.title,
  };
}

export default async function AnalyticsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/analytics">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const { analytics } = getDictionary(locale).pages;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 sm:gap-8">
      <PageHeader title={analytics.title} description={analytics.description} />
      <Suspense fallback={<AnalyticsSkeleton locale={locale} />}>
        <AnalyticsContent locale={locale} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
