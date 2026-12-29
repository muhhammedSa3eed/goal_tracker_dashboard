import type { Metadata } from "next";
import { ChartLineIcon } from "lucide-react";
import { PlaceholderPage } from "@/components/shared/placeholder-page";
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
}: PageProps<"/[locale]/analytics">) {
  const { locale } = await params;
  const t = getDictionary(resolveLocale(locale));
  return <PlaceholderPage page={t.pages.analytics} icon={ChartLineIcon} />;
}
