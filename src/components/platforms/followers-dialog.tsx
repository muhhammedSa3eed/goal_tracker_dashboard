"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { SerializedAccount } from "@/components/platforms/platforms-manager";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { recordFollowersAction } from "@/server/actions/social-accounts";

/** Record a dated follower count. Mount with a `key` per account. */
export function FollowersDialog({
  account,
  audienceName,
  p,
  onClose,
}: {
  account: SerializedAccount;
  audienceName: string;
  p: Dictionary["platforms"];
  onClose: () => void;
}) {
  const router = useRouter();
  const [value, setValue] = React.useState(
    account.followers === null ? "" : String(account.followers)
  );
  const [error, setError] = React.useState<string | null>(null);
  const [isSaving, startSaving] = React.useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startSaving(async () => {
      const result = await recordFollowersAction({
        accountId: account.id,
        followers: value,
      });
      if (result.ok) {
        onClose();
        router.refresh();
        return;
      }
      setError(
        result.error.fields?.followers ? p.fieldFollowers : p.followersError
      );
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{p.updateFollowers}</DialogTitle>
          <DialogDescription>
            <span className="font-medium text-foreground">
              {account.displayName}
            </span>
            {" — "}
            {p.followersNote}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="account-followers" className="text-xs font-medium">
              {audienceName}
            </label>
            <Input
              id="account-followers"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "account-followers-error" : undefined}
              required
            />
            {error ? (
              <p
                id="account-followers-error"
                className="text-xs text-destructive"
              >
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
            >
              {p.cancel}
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? p.saving : p.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
