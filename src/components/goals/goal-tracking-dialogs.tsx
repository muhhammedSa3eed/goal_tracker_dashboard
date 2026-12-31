"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { PencilIcon, Trash2Icon } from "lucide-react";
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
import type {
  SerializedGoal,
  SerializedMilestone,
} from "@/components/goals/goals-manager";
import type { Dictionary } from "@/i18n/dictionaries/en";
import {
  createMilestoneAction,
  deleteMilestoneAction,
  updateGoalProgressAction,
  updateMilestoneAction,
} from "@/server/actions/goals";

type Strings = Dictionary["goals"];

function Field({
  id,
  label,
  error,
  ...props
}: { id: string; label: string; error?: string } & React.ComponentProps<
  typeof Input
>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium">
        {label}
      </label>
      <Input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        required
        {...props}
      />
      {error ? (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Quick update of a goal's current value. Mount with a `key` per goal. */
export function GoalValueDialog({
  goal,
  g,
  onClose,
}: {
  goal: SerializedGoal;
  g: Strings;
  onClose: () => void;
}) {
  const router = useRouter();
  const [value, setValue] = React.useState(String(goal.currentValue));
  const [error, setError] = React.useState<string>();
  const [isSaving, startSaving] = React.useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    startSaving(async () => {
      const result = await updateGoalProgressAction({
        id: goal.id,
        currentValue: value,
      });
      if (result.ok) {
        onClose();
        router.refresh();
        return;
      }
      const issue = result.error.fields?.currentValue?.[0];
      setError(
        issue === "ENGAGEMENT_RANGE"
          ? g.fieldEngagement
          : issue
            ? g.fieldCurrent
            : g.formError
      );
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{g.updateValue}</DialogTitle>
          <DialogDescription>
            <span className="font-medium text-foreground">{goal.title}</span>
            {" — "}
            {g.updateValueNote}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <Field
            id="progress-value"
            label={g.currentValue}
            error={error}
            type="number"
            step="any"
            min="0"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
            >
              {g.cancel}
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? g.saving : g.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const EMPTY = { id: null as string | null, title: "", targetValue: "" };

/** Add, edit, and delete a goal's milestones. */
export function GoalMilestonesDialog({
  goal,
  g,
  onClose,
}: {
  goal: SerializedGoal;
  g: Strings;
  onClose: () => void;
}) {
  const router = useRouter();
  const [draft, setDraft] = React.useState(EMPTY);
  const [errors, setErrors] = React.useState<{
    title?: string;
    targetValue?: string;
    form?: string;
  }>({});
  const [isPending, startTransition] = React.useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    startTransition(async () => {
      const fields = { title: draft.title, targetValue: draft.targetValue };
      const result = draft.id
        ? await updateMilestoneAction({ id: draft.id, ...fields })
        : await createMilestoneAction({ goalId: goal.id, ...fields });
      if (result.ok) {
        setDraft(EMPTY);
        router.refresh();
        return;
      }
      const issues = result.error.fields;
      setErrors({
        title: issues?.title ? g.fieldMilestoneTitle : undefined,
        targetValue: issues?.targetValue
          ? issues.targetValue[0] === "NOT_BELOW_GOAL"
            ? g.fieldMilestoneBelowGoal
            : g.fieldTarget
          : undefined,
        form: issues ? undefined : g.milestoneError,
      });
    });
  }

  function handleDelete(milestone: SerializedMilestone) {
    setErrors({});
    startTransition(async () => {
      const result = await deleteMilestoneAction({ id: milestone.id });
      if (!result.ok) {
        setErrors({ form: g.milestoneError });
        return;
      }
      if (draft.id === milestone.id) setDraft(EMPTY);
      router.refresh();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{g.milestones}</DialogTitle>
          <DialogDescription>
            <span className="font-medium text-foreground">{goal.title}</span>
            {" — "}
            {g.milestonesNote} ({g.targetLabel}: {goal.targetDisplay})
          </DialogDescription>
        </DialogHeader>

        {goal.milestones.length === 0 ? (
          <p className="text-xs text-muted-foreground">{g.noMilestones}</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-lg border">
            {goal.milestones.map((milestone) => (
              <li key={milestone.id} className="flex items-center gap-1 px-2.5 py-1">
                <span className="min-w-0 flex-1 break-words text-xs">
                  {milestone.title}{" "}
                  <span className="font-mono text-muted-foreground">
                    {milestone.targetDisplay}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`${g.editMilestone}: ${milestone.title}`}
                  disabled={isPending}
                  onClick={() => {
                    setErrors({});
                    setDraft({
                      id: milestone.id,
                      title: milestone.title,
                      targetValue: String(milestone.targetValue),
                    });
                  }}
                >
                  <PencilIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  aria-label={`${g.deleteMilestone}: ${milestone.title}`}
                  disabled={isPending}
                  onClick={() => handleDelete(milestone)}
                >
                  <Trash2Icon />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 border-t pt-3">
          <Field
            id="milestone-title"
            label={g.milestoneTitle}
            error={errors.title}
            maxLength={120}
            value={draft.title}
            onChange={(event) =>
              setDraft((current) => ({ ...current, title: event.target.value }))
            }
          />
          <Field
            id="milestone-target"
            label={g.milestoneTarget}
            error={errors.targetValue}
            type="number"
            step="any"
            min="0"
            value={draft.targetValue}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                targetValue: event.target.value,
              }))
            }
          />
          {errors.form ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{errors.form}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => (draft.id ? setDraft(EMPTY) : onClose())}
            >
              {draft.id ? g.cancel : g.close}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? g.saving : draft.id ? g.save : g.addMilestone}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
