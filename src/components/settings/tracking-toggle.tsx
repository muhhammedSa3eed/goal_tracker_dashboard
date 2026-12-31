"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { setSocialAccountActiveAction } from "@/server/actions/social-accounts";

/** Pause or resume one account; the same switch as on the Platforms page. */
export function TrackingToggle({
  accountId,
  accountName,
  isActive,
  label,
  p,
}: {
  accountId: string;
  accountName: string;
  isActive: boolean;
  label: string;
  p: Dictionary["platforms"];
}) {
  const router = useRouter();
  const [hasFailed, setHasFailed] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  return (
    <div className="flex flex-col gap-1">
      <label className="flex w-fit items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isActive}
          disabled={isPending}
          aria-label={`${label}: ${accountName}`}
          onChange={(event) => {
            const next = event.target.checked;
            setHasFailed(false);
            startTransition(async () => {
              const result = await setSocialAccountActiveAction({
                id: accountId,
                isActive: next,
              });
              if (result.ok) router.refresh();
              else setHasFailed(true);
            });
          }}
          className="size-4 accent-primary"
        />
        {label}
      </label>
      {hasFailed ? (
        <p role="alert" className="text-xs text-destructive">
          {p.statusUpdateError}
        </p>
      ) : null}
    </div>
  );
}
