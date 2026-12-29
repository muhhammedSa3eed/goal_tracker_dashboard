import type { Metadata } from "next";
import { TargetIcon } from "lucide-react";
import { PlaceholderPage } from "@/components/shared/placeholder-page";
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
}: PageProps<"/[locale]/goals">) {
  const { locale } = await params;
  const t = getDictionary(resolveLocale(locale));
  return <PlaceholderPage page={t.pages.goals} icon={TargetIcon} />;
}
