import type { Metadata } from "next";
import { LayoutDashboardIcon } from "lucide-react";
import { PlaceholderPage } from "@/components/shared/placeholder-page";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(resolveLocale(locale)).pages.overview.title };
}

export default async function OverviewPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  const t = getDictionary(resolveLocale(locale));
  return <PlaceholderPage page={t.pages.overview} icon={LayoutDashboardIcon} />;
}
