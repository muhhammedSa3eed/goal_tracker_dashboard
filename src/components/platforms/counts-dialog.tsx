"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Trash2Icon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import {
  deleteManualEntryAction,
  recordCountsAction,
} from "@/server/actions/social-accounts";

type Errors = { followers?: string; views?: string; form?: string };

/** Record dated counts and delete wrong ones. Mount with a `key` per account. */
export function CountsDialog({
  account,
  audienceName,
  syncedCounts,
  p,
  onClose,
}: {
  account: SerializedAccount;
  audienceName: string;
  /** Counts that come from the platform and cannot be typed in. */
  syncedCounts: readonly ("followers" | "views")[];
  p: Dictionary["platforms"];
  onClose: () => void;
}) {
  const router = useRouter();
  const [values, setValues] = React.useState({ followers: "", views: "" });
  const [errors, setErrors] = React.useState<Errors>({});
  const [confirmId, setConfirmId] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    startTransition(async () => {
      const result = await recordCountsAction({
        accountId: account.id,
        ...values,
      });
      if (result.ok) {
        onClose();
        router.refresh();
        return;
      }
      const fields = result.error.fields;
      setErrors({
        followers: fields?.followers ? p.fieldCount : undefined,
        views: fields?.views ? p.fieldCount : undefined,
        form: fields?._root
          ? p.countsRequired
          : fields
            ? undefined
            : p.countsError,
      });
    });
  }

  function handleDelete(id: string) {
    setErrors({});
    startTransition(async () => {
      const result = await deleteManualEntryAction({ id });
      setConfirmId(null);
      if (!result.ok) setErrors({ form: p.entryDeleteError });
      router.refresh();
    });
  }

  // The last known value is only a hint: saving it untouched would record an
  // old number as a new one.
  const allFields = [
    { key: "followers", label: audienceName, last: account.followers },
    {
      key: "views",
      label: p.totalViews,
      last: account.entries.find((entry) => entry.views !== null)?.views ?? null,
    },
  ] as const;
  const fields = allFields.filter(({ key }) => !syncedCounts.includes(key));

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{p.updateCounts}</DialogTitle>
          <DialogDescription>
            <span className="font-medium text-foreground">
              {account.displayName}
            </span>
            {" — "}
            {p.countsNote}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {syncedCounts.length > 0 ? (
            <p className="text-xs leading-5 text-muted-foreground">
              {fields.length > 0 ? p.someSynced : p.allSynced}
            </p>
          ) : null}
          {fields.map(({ key, label, last }) => (
            <div key={key} className="flex flex-col gap-1.5">
              <label htmlFor={`account-${key}`} className="text-xs font-medium">
                {label}
              </label>
              <Input
                id={`account-${key}`}
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                placeholder={
                  last === null ? undefined : `${p.lastValue}: ${last}`
                }
                value={values[key]}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    [key]: event.target.value,
                  }))
                }
                aria-invalid={Boolean(errors[key])}
                aria-describedby={errors[key] ? `account-${key}-error` : undefined}
              />
              {errors[key] ? (
                <p
                  id={`account-${key}-error`}
                  className="text-xs text-destructive"
                >
                  {errors[key]}
                </p>
              ) : null}
            </div>
          ))}
          {errors.form ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{errors.form}</AlertDescription>
            </Alert>
          ) : null}

          {account.entries.length > 0 ? (
            <section className="flex flex-col gap-1.5 border-t pt-3">
              <h3 className="text-xs font-medium">{p.savedEntries}</h3>
              <ul className="flex max-h-48 flex-col divide-y overflow-y-auto rounded-lg border">
                {account.entries.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center gap-2 px-2.5 py-1 text-xs"
                  >
                    <span className="min-w-0 flex-1">
                      {entry.label}
                      <span className="block text-muted-foreground">
                        {entry.recordedLabel}
                      </span>
                    </span>
                    {confirmId === entry.id ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={isPending}
                          onClick={() => handleDelete(entry.id)}
                        >
                          {p.confirmEntryDelete}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={isPending}
                          onClick={() => setConfirmId(null)}
                        >
                          {p.keepEntry}
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        aria-label={`${p.deleteEntry}: ${entry.label}, ${entry.recordedLabel}`}
                        disabled={isPending}
                        onClick={() => setConfirmId(entry.id)}
                      >
                        <Trash2Icon />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isPending}
            >
              {p.cancel}
            </Button>
            {fields.length > 0 ? (
              <Button type="submit" disabled={isPending}>
                {isPending ? p.saving : p.save}
              </Button>
            ) : null}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
