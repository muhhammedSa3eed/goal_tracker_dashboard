import { Skeleton } from "@/components/ui/skeleton";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";

/** Deterministic fallback for the streamed settings. */
export function SettingsSkeleton({ locale }: { locale: Locale }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={getDictionary(locale).states.loading}
      className="flex flex-col gap-5"
    >
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-56 rounded-xl" />
      ))}
    </div>
  );
}
