"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { CompassIcon, HouseIcon } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export default function NotFound() {
  const params = useParams<{ locale?: string }>();
  const locale = resolveLocale(params.locale);
  const t = getDictionary(locale);

  return (
    <AppShell locale={locale}>
      <div className="flex flex-1 items-center justify-center py-10">
        <Empty className="max-w-lg gap-5 rounded-2xl border border-dashed border-border bg-card/60 py-14 backdrop-blur-sm">
          <EmptyHeader className="max-w-sm gap-3">
            <EmptyMedia
              variant="icon"
              className="size-11 rounded-xl bg-primary/10 text-primary"
            >
              <CompassIcon />
            </EmptyMedia>
            <EmptyTitle className="text-base font-semibold">
              {t.states.notFoundTitle}
            </EmptyTitle>
            <EmptyDescription className="leading-6">
              {t.states.notFoundDescription}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={`/${locale}`} />}
            >
              <HouseIcon data-icon="inline-start" />
              {t.states.backToOverview}
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    </AppShell>
  );
}
