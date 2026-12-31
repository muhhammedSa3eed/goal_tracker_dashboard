import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { OverviewContent } from "@/components/overview/overview-content";
import { OverviewSkeleton } from "@/components/overview/overview-skeleton";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(resolveLocale(locale)).pages.overview.title };
}

export default async function OverviewPage({
  params,
  searchParams,
}: PageProps<"/[locale]">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const { overview } = getDictionary(locale).pages;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 sm:gap-8">
      <PageHeader title={overview.title} description={overview.description} />
      <Suspense fallback={<OverviewSkeleton locale={locale} />}>
        <OverviewContent locale={locale} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
