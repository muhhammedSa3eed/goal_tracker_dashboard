"use client";

import { useParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

/**
 * Route-level loading state: a silent skeleton that mirrors the page header
 * and content panel, with a localized status label for assistive tech.
 */
export default function Loading() {
  const params = useParams<{ locale?: string }>();
  const t = getDictionary(resolveLocale(params.locale));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={t.states.loading}
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 sm:gap-8"
    >
      <div className="flex max-w-3xl flex-col gap-3">
        <Skeleton className="h-8 w-44 rounded-lg" />
        <Skeleton className="h-4 w-full max-w-xl rounded-md" />
      </div>
      <Skeleton className="min-h-80 flex-1 rounded-2xl" />
    </div>
  );
}
