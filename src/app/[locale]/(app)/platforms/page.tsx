import type { Metadata } from "next";
import { Share2Icon } from "lucide-react";
import { PlaceholderPage } from "@/components/shared/placeholder-page";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/platforms">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(resolveLocale(locale)).pages.platforms.title };
}

export default async function PlatformsPage({
  params,
}: PageProps<"/[locale]/platforms">) {
  const { locale } = await params;
  const t = getDictionary(resolveLocale(locale));
  return <PlaceholderPage page={t.pages.platforms} icon={Share2Icon} />;
}
