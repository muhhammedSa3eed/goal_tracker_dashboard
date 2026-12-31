import { Skeleton } from "@/components/ui/skeleton";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";

/** Deterministic fallback for the streamed charts. */
export function AnalyticsSkeleton({ locale }: { locale: Locale }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={getDictionary(locale).states.loading}
      className="flex flex-col gap-5"
    >
      <Skeleton className="h-8 w-80 max-w-full rounded-lg" />
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-80 rounded-xl" />
      ))}
    </div>
  );
}
