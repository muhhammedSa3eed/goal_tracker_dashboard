import { Skeleton } from "@/components/ui/skeleton";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";

/** Deterministic fallback for the streamed overview data region. */
export function OverviewSkeleton({ locale }: { locale: Locale }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={getDictionary(locale).states.loading}
      className="flex flex-col gap-5"
    >
      <Skeleton className="h-8 w-72 max-w-full rounded-lg" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-32 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-56 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
