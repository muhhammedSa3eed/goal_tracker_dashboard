import type { Metadata } from "next";
import { SettingsIcon } from "lucide-react";
import { PlaceholderPage } from "@/components/shared/placeholder-page";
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
  const { locale } = await params;
  const t = getDictionary(resolveLocale(locale));
  return <PlaceholderPage page={t.pages.settings} icon={SettingsIcon} />;
}
