import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { SettingsContent } from "@/components/settings/settings-content";
import { SettingsSkeleton } from "@/components/settings/settings-skeleton";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/settings">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(resolveLocale(locale)).pages.settings.title };
}

export default async function SettingsPage({
  params,
}: PageProps<"/[locale]/settings">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const { settings } = getDictionary(locale).pages;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 sm:gap-8">
      <PageHeader title={settings.title} description={settings.description} />
      <Suspense fallback={<SettingsSkeleton locale={locale} />}>
        <SettingsContent locale={locale} />
      </Suspense>
    </div>
  );
}
