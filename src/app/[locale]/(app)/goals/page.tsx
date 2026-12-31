import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { GoalsContent } from "@/components/goals/goals-content";
import { GoalsSkeleton } from "@/components/goals/goals-skeleton";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/goals">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(resolveLocale(locale)).pages.goals.title };
}

export default async function GoalsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/goals">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const t = getDictionary(locale);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 sm:gap-8">
      <PageHeader
        title={t.pages.goals.title}
        description={t.pages.goals.description}
      />
      <Suspense fallback={<GoalsSkeleton locale={locale} />}>
        <GoalsContent locale={locale} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
