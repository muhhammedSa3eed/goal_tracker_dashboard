import type { LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { PlaceholderState } from "@/components/shared/placeholder-state";
type PlaceholderPageProps = {
  page: {
    title: string;
    description: string;
    placeholderTitle: string;
    placeholderDescription: string;
    phase: string;
  };
  icon: LucideIcon;
};

/**
 * Route shell for sections scheduled in a later phase: localized page header
 * plus an honest "not built yet" empty state. Replaced by real features when
 * the matching phase is implemented.
 */
export function PlaceholderPage({ page, icon }: PlaceholderPageProps) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 sm:gap-8">
      <PageHeader title={page.title} description={page.description} />
      <PlaceholderState
        icon={icon}
        badge={page.phase}
        title={page.placeholderTitle}
        description={page.placeholderDescription}
      />
    </div>
  );
}
