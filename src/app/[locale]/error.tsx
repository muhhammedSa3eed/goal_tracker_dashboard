"use client";

import { useParams } from "next/navigation";
import { RotateCcwIcon, TriangleAlertIcon } from "lucide-react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

/**
 * Error state for every route under /[locale]. Never prints the raw error
 * message (it could contain sensitive server details); only the digest
 * reference that maps to server logs is shown.
 */
export default function RouteError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const params = useParams<{ locale?: string }>();
  const locale = resolveLocale(params.locale);
  const t = getDictionary(locale);

  const digest =
    error &&
    typeof error === "object" &&
    "digest" in error &&
    typeof error.digest === "string"
      ? error.digest
      : null;

  return (
    <AppShell locale={locale}>
      <div className="flex flex-1 items-center justify-center py-10">
        <Alert
          variant="destructive"
          className="w-full max-w-lg bg-card p-4 shadow-sm ring-1 ring-foreground/5"
        >
          <TriangleAlertIcon />
          <AlertTitle className="text-base font-semibold">
            {t.states.errorTitle}
          </AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            <p className="leading-6">{t.states.errorDescription}</p>
            {digest ? (
              <p className="font-mono text-xs text-muted-foreground">
                {t.states.errorReference}: {digest}
              </p>
            ) : null}
            <Button variant="outline" size="sm" onClick={() => retry()}>
              <RotateCcwIcon data-icon="inline-start" />
              {t.states.retry}
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    </AppShell>
  );
}
