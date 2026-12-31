import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { PlatformsContent } from "@/components/platforms/platforms-content";
import { PlatformsSkeleton } from "@/components/platforms/platforms-skeleton";
import { locales, resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { PLATFORM_SLUGS, type PlatformSlug } from "@/server/validators/social-account";

function isPlatformSlug(value: string): value is PlatformSlug {
  return (PLATFORM_SLUGS as readonly string[]).includes(value);
}

export function generateStaticParams() {
  return locales.flatMap((locale) =>
    PLATFORM_SLUGS.map((slug) => ({ locale, slug }))
  );
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/platforms/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isPlatformSlug(slug)) return {};
  const t = getDictionary(resolveLocale(locale));
  return { title: `${t.platforms.names[slug]} · ${t.platforms.title}` };
}

export default async function PlatformDetailPage({
  params,
  searchParams,
}: PageProps<"/[locale]/platforms/[slug]">) {
  const { locale: rawLocale, slug } = await params;
  if (!isPlatformSlug(slug)) notFound();

  const locale = resolveLocale(rawLocale);
  const t = getDictionary(locale);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 sm:gap-8">
      <PageHeader
        title={t.platforms.names[slug]}
        description={t.platforms.description}
      />
      <Suspense fallback={<PlatformsSkeleton locale={locale} count={1} />}>
        <PlatformsContent
          locale={locale}
          slug={slug}
          searchParams={searchParams}
        />
      </Suspense>
    </div>
  );
}
