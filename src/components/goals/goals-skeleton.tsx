import { Skeleton } from "@/components/ui/skeleton";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";

/** Deterministic fallback for the streamed goals data region. */
export function GoalsSkeleton({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={t.states.loading}
      className="flex flex-col gap-5"
    >
      <Skeleton className="h-9 w-full rounded-lg" />
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => (
          <Skeleton key={index} className="h-48 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
