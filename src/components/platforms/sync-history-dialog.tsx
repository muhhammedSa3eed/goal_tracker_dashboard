"use client";

import { CircleCheckIcon, CircleXIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { SerializedAccount } from "@/components/platforms/platforms-manager";
import type { Dictionary } from "@/i18n/dictionaries/en";

/** The latest sync attempts of one account, with the reason for failures. */
export function SyncHistoryDialog({
  account,
  c,
  onClose,
}: {
  account: SerializedAccount;
  c: Dictionary["connections"];
  onClose: () => void;
}) {
  const messages: Record<string, string> = c.results;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{c.history}</DialogTitle>
          <DialogDescription>
            <span className="font-medium text-foreground">
              {account.displayName}
            </span>
            {" — "}
            {c.historyNote}
          </DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col divide-y rounded-lg border">
          {account.syncs.map((sync) => (
            <li key={sync.id} className="flex items-start gap-2 px-2.5 py-2 text-xs">
              {sync.isSuccess ? (
                <CircleCheckIcon
                  aria-hidden="true"
                  className="mt-0.5 size-3.5 shrink-0 text-primary"
                />
              ) : (
                <CircleXIcon
                  aria-hidden="true"
                  className="mt-0.5 size-3.5 shrink-0 text-destructive"
                />
              )}
              <div className="min-w-0">
                <p className="font-medium">
                  {sync.isSuccess ? c.syncSucceeded : c.syncFailed}
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    · {c.triggers[sync.trigger]} · {sync.atLabel}
                  </span>
                </p>
                {sync.isSuccess ? null : (
                  <p className="leading-5 text-muted-foreground">
                    {messages[sync.reason ?? ""] ?? c.results.UNEXPECTED}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {c.close}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
