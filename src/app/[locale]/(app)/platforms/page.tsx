import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { PlatformsContent } from "@/components/platforms/platforms-content";
import { PlatformsSkeleton } from "@/components/platforms/platforms-skeleton";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/platforms">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(resolveLocale(locale)).platforms.title };
}

export default async function PlatformsPage({
  params,
}: PageProps<"/[locale]/platforms">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const t = getDictionary(locale);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 sm:gap-8">
      <PageHeader
        title={t.platforms.title}
        description={t.platforms.description}
      />
      <Suspense fallback={<PlatformsSkeleton locale={locale} />}>
        <PlatformsContent locale={locale} />
      </Suspense>
    </div>
  );
}
