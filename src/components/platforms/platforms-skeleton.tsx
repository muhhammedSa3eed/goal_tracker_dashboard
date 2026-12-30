import { Skeleton } from "@/components/ui/skeleton";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";

/** Deterministic fallback for the streamed platforms data region. */
export function PlatformsSkeleton({
  locale,
  count = 3,
}: {
  locale: Locale;
  count?: number;
}) {
  const t = getDictionary(locale);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={t.states.loading}
      className={count === 1 ? "grid gap-5" : "grid gap-5 lg:grid-cols-3"}
    >
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-48 rounded-xl" />
      ))}
    </div>
  );
}
