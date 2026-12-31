"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  FlagIcon,
  GlobeIcon,
  InfoIcon,
  PencilIcon,
  PlusIcon,
  TargetIcon,
  Trash2Icon,
  TrendingUpIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { GoalProgress } from "@/components/goals/goal-progress";
import {
  GoalMilestonesDialog,
  GoalValueDialog,
} from "@/components/goals/goal-tracking-dialogs";
import {
  createGoalAction,
  deleteGoalAction,
  updateGoalAction,
} from "@/server/actions/goals";
import type { ActionResult } from "@/lib/errors";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import {
  GOAL_TRACKING_STATES,
  type GoalTrackingState,
} from "@/lib/goal-tracking";
import { isOpenState } from "@/lib/overview";
import {
  GOAL_CATEGORIES,
  GOAL_SELECTABLE_STATUSES,
  type GoalCategory,
  type GoalStatus,
} from "@/server/validators/goal";
import { PLATFORM_SLUGS, type PlatformSlug } from "@/server/validators/social-account";

export type SerializedMilestone = {
  id: string;
  title: string;
  targetValue: number;
  targetDisplay: string;
  isReached: boolean;
  reachedAtLabel: string | null;
};

export type SerializedGoal = {
  id: string;
  title: string;
  platformSlug: PlatformSlug | null;
  category: GoalCategory;
  targetValue: number;
  currentValue: number;
  startDate: string;
  deadline: string;
  targetDisplay: string;
  currentDisplay: string;
  startDateLabel: string;
  deadlineLabel: string;
  /** Follows the saved follower counts while the goal is active. */
  autoUpdate: boolean;
  /** Stored status, used by the edit form. */
  status: GoalStatus;
  /** Derived state, used for display and filtering. */
  state: GoalTrackingState;
  progress: number;
  progressLabel: string;
  timelineLabels: string[];
  milestones: SerializedMilestone[];
  achievementLabel: string | null;
  completedAtLabel: string | null;
};

type SelectableStatus = (typeof GOAL_SELECTABLE_STATUSES)[number];
type FormValues = {
  title: string;
  platformSlug: "" | PlatformSlug;
  category: GoalCategory;
  targetValue: string;
  currentValue: string;
  startDate: string;
  deadline: string;
  status: SelectableStatus;
  autoUpdate: boolean;
};
type FormState = { open: boolean; goal: SerializedGoal | null };
type FieldErrors = Partial<Record<keyof FormValues, string>>;
export type GoalFilters = {
  platform: "ALL" | "GLOBAL" | PlatformSlug;
  /** OPEN covers in-progress and overdue goals. */
  status: "ALL" | "OPEN" | GoalTrackingState;
  category: "ALL" | GoalCategory;
};

const EMPTY_VALUES: FormValues = {
  title: "",
  platformSlug: "",
  category: "FOLLOWERS",
  targetValue: "",
  currentValue: "0",
  startDate: "",
  deadline: "",
  status: "ACTIVE",
  autoUpdate: false,
};

const DEFAULT_FILTERS: GoalFilters = {
  platform: "ALL",
  status: "ALL",
  category: "ALL",
};

const SELECT_CLASS =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";
const OPTION_CLASS = "bg-popover text-popover-foreground";

function localizeFieldErrors(
  fields: Record<string, string[]> | undefined,
  t: ReturnType<typeof getDictionary>
): FieldErrors {
  if (!fields) return {};
  const g = t.goals;
  const out: FieldErrors = {};
  for (const [key, messages] of Object.entries(fields)) {
    const combined = messages.join(" ");
    if (key === "title") out.title = g.fieldTitle;
    else if (key === "targetValue") {
      out.targetValue = combined.includes("Engagement")
        ? g.fieldEngagement
        : combined.includes("BELOW_MILESTONE")
          ? g.fieldTargetBelowMilestone
          : g.fieldTarget;
    } else if (key === "currentValue") {
      out.currentValue = combined.includes("Engagement")
        ? g.fieldEngagement
        : g.fieldCurrent;
    } else if (key === "deadline" && combined.includes("on or after")) {
      out.deadline = g.fieldDates;
    } else if (key === "startDate" || key === "deadline") {
      out[key] = g.fieldDateInvalid;
    }
  }
  return out;
}

function StateBadge({
  state,
  labels,
}: {
  state: GoalTrackingState;
  labels: Record<GoalTrackingState, string>;
}) {
  const variant =
    state === "IN_PROGRESS"
      ? "default"
      : state === "COMPLETED"
        ? "secondary"
        : state === "OVERDUE"
          ? "destructive"
          : "outline";
  return <Badge variant={variant}>{labels[state]}</Badge>;
}

type GoalsManagerProps = {
  locale: Locale;
  goals: SerializedGoal[];
  initialFilters: GoalFilters;
  /** Goal to scroll to and highlight when opened from a link. */
  focusGoalId: string | null;
  /** Latest follower total per platform slug, and "ALL"; null if none. */
  audienceTotals: Record<string, string | null>;
};

/**
 * Next.js keeps hidden pages and their state. This key makes every link to this
 * page start from the filters in its URL, while browser back/forward still
 * restores the filters the user left. `bfcacheId` does not change when only the
 * query does, so the URL's filters are part of the key.
 */
export function GoalsManager(props: GoalsManagerProps) {
  const { bfcacheId } = useRouter();
  const key = JSON.stringify([
    bfcacheId,
    props.initialFilters,
    props.focusGoalId,
  ]);
  return <GoalsView key={key} {...props} />;
}

function GoalsView({
  locale,
  goals,
  initialFilters,
  focusGoalId,
  audienceTotals,
}: GoalsManagerProps) {
  const t = getDictionary(locale);
  const g = t.goals;
  const router = useRouter();
  const focusedCard = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    focusedCard.current?.scrollIntoView({ block: "center" });
  }, []);

  const [form, setForm] = React.useState<FormState>({ open: false, goal: null });
  const [values, setValues] = React.useState<FormValues>(EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSaving, startSaving] = React.useTransition();

  const [deleteTarget, setDeleteTarget] = React.useState<SerializedGoal | null>(
    null
  );
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [isDeleting, startDeleting] = React.useTransition();

  const [trackingDialog, setTrackingDialog] = React.useState<{
    kind: "value" | "milestones";
    goalId: string;
  } | null>(null);
  // Looked up by id so an open dialog follows refreshed data.
  const trackedGoal = goals.find((goal) => goal.id === trackingDialog?.goalId);

  const [filters, setFilters] = React.useState<GoalFilters>(initialFilters);
  const hasFilters =
    filters.platform !== "ALL" ||
    filters.status !== "ALL" ||
    filters.category !== "ALL";

  const visibleGoals = goals.filter((goal) => {
    if (filters.platform === "GLOBAL" && goal.platformSlug !== null) return false;
    if (
      filters.platform !== "ALL" &&
      filters.platform !== "GLOBAL" &&
      goal.platformSlug !== filters.platform
    ) {
      return false;
    }
    if (filters.status === "OPEN") {
      if (!isOpenState(goal.state)) return false;
    } else if (filters.status !== "ALL" && goal.state !== filters.status) {
      return false;
    }
    if (filters.category !== "ALL" && goal.category !== filters.category) {
      return false;
    }
    return true;
  });

  function openCreate() {
    setValues(EMPTY_VALUES);
    setFieldErrors({});
    setFormError(null);
    setForm({ open: true, goal: null });
  }

  function openEdit(goal: SerializedGoal) {
    setValues({
      title: goal.title,
      platformSlug: goal.platformSlug ?? "",
      category: goal.category,
      targetValue: String(goal.targetValue),
      currentValue: String(goal.currentValue),
      startDate: goal.startDate,
      deadline: goal.deadline,
      // MISSED is derived and not selectable; every other status is kept so
      // editing a completed goal does not reopen it or clear `completedAt`.
      status: goal.status === "MISSED" ? "ACTIVE" : goal.status,
      autoUpdate: goal.autoUpdate,
    });
    setFieldErrors({});
    setFormError(null);
    setForm({ open: true, goal });
  }

  function closeForm() {
    if (isSaving) return;
    setForm((current) => ({ ...current, open: false }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    startSaving(async () => {
      const payload = {
        title: values.title,
        platformSlug: values.platformSlug || null,
        category: values.category,
        targetValue: values.targetValue,
        currentValue: values.currentValue,
        startDate: values.startDate,
        deadline: values.deadline,
        status: values.status,
        autoUpdate: values.autoUpdate,
      };
      const result: ActionResult<{ id: string }> = form.goal
        ? await updateGoalAction({ id: form.goal.id, ...payload })
        : await createGoalAction(payload);

      if (result.ok) {
        setForm((current) => ({ ...current, open: false }));
        router.refresh();
        return;
      }

      setFormError(g.formError);
      setFieldErrors(localizeFieldErrors(result.error.fields, t));
    });
  }

  function handleDelete() {
    if (!deleteTarget) return;
    setDeleteError(null);

    startDeleting(async () => {
      const result = await deleteGoalAction({ id: deleteTarget.id });
      if (result.ok) {
        setDeleteTarget(null);
        router.refresh();
        return;
      }
      setDeleteError(g.deleteError);
    });
  }

  const canAutoUpdate = values.category === "FOLLOWERS";
  const audienceTotal = audienceTotals[values.platformSlug || "ALL"];
  // While following, the server takes the value from the saved counts.
  const isFollowing =
    canAutoUpdate &&
    values.autoUpdate &&
    values.status === "ACTIVE" &&
    audienceTotal !== null;

  const countLabel = `${goals.length} ${
    goals.length === 1 ? g.goalCountOne : g.goalsCount
  }`;

  return (
    <div className="flex flex-col gap-5">
      <Alert>
        <InfoIcon />
        <AlertTitle className="text-sm font-medium">{g.helperTitle}</AlertTitle>
        <AlertDescription className="text-xs text-muted-foreground">
          {g.helperNote}
        </AlertDescription>
      </Alert>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{countLabel}</Badge>
          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFilters(DEFAULT_FILTERS)}
            >
              {g.clearFilters}
            </Button>
          ) : null}
        </div>
        <Button onClick={openCreate}>
          <PlusIcon />
          {g.addGoal}
        </Button>
      </div>

      <Card>
        <CardContent className="pt-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="filter-platform" className="text-xs font-medium">
                {g.filterPlatform}
              </label>
              <select
                id="filter-platform"
                className={SELECT_CLASS}
                value={filters.platform}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    platform: event.target.value as GoalFilters["platform"],
                  }))
                }
              >
                <option className={OPTION_CLASS} value="ALL">
                  {g.allPlatforms}
                </option>
                <option className={OPTION_CLASS} value="GLOBAL">
                  {g.globalBadge}
                </option>
                {PLATFORM_SLUGS.map((slug) => (
                  <option className={OPTION_CLASS} key={slug} value={slug}>
                    {t.platforms.names[slug]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="filter-status" className="text-xs font-medium">
                {g.filterStatus}
              </label>
              <select
                id="filter-status"
                className={SELECT_CLASS}
                value={filters.status}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    status: event.target.value as GoalFilters["status"],
                  }))
                }
              >
                <option className={OPTION_CLASS} value="ALL">
                  {g.allStatuses}
                </option>
                <option className={OPTION_CLASS} value="OPEN">
                  {g.openStates}
                </option>
                {GOAL_TRACKING_STATES.map((state) => (
                  <option className={OPTION_CLASS} key={state} value={state}>
                    {g.states[state]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="filter-category" className="text-xs font-medium">
                {g.filterCategory}
              </label>
              <select
                id="filter-category"
                className={SELECT_CLASS}
                value={filters.category}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    category: event.target.value as GoalFilters["category"],
                  }))
                }
              >
                <option className={OPTION_CLASS} value="ALL">
                  {g.allCategories}
                </option>
                {GOAL_CATEGORIES.map((category) => (
                  <option className={OPTION_CLASS} key={category} value={category}>
                    {g.categories[category]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {goals.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-xl border border-dashed px-4 py-12 text-center">
          <TargetIcon className="size-6 text-muted-foreground" />
          <p className="text-sm font-medium text-foreground">{g.noGoals}</p>
          <p className="text-xs text-muted-foreground">{g.noGoalsHint}</p>
        </div>
      ) : visibleGoals.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-xl border border-dashed px-4 py-12 text-center">
          <p className="text-sm font-medium text-foreground">
            {g.noMatchingGoals}
          </p>
          <p className="text-xs text-muted-foreground">{g.noMatchingHint}</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visibleGoals.map((goal) => (
            <Card
              key={goal.id}
              ref={goal.id === focusGoalId ? focusedCard : undefined}
              className={
                goal.id === focusGoalId ? "ring-2 ring-primary" : undefined
              }
            >
              <CardContent className="flex flex-1 flex-col gap-3.5 pt-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="min-w-0 flex-1 text-sm font-semibold text-foreground">
                    {goal.title}
                  </h2>
                  <StateBadge state={goal.state} labels={g.states} />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="secondary">{g.categories[goal.category]}</Badge>
                  <Badge variant="outline">
                    {goal.platformSlug ? (
                      t.platforms.names[goal.platformSlug]
                    ) : (
                      <>
                        <GlobeIcon />
                        {g.globalBadge}
                      </>
                    )}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 px-3 py-2.5">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">
                      {g.targetLabel}
                    </span>
                    <span className="font-mono text-sm font-medium text-foreground">
                      {goal.targetDisplay}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">
                      {goal.autoUpdate ? g.currentAutomatic : g.currentLabel}
                    </span>
                    <span className="font-mono text-sm font-medium text-foreground">
                      {goal.currentDisplay}
                    </span>
                  </div>
                </div>

                <GoalProgress goal={goal} g={g} />

                <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      {g.startDate}: {goal.startDateLabel}
                    </span>
                    <span>
                      {g.deadline}: {goal.deadlineLabel}
                    </span>
                  </div>
                  {goal.completedAtLabel ? (
                    <span>
                      {g.completedOn}: {goal.completedAtLabel}
                    </span>
                  ) : null}
                </div>

                <div className="mt-auto flex flex-wrap items-center justify-end gap-1 border-t pt-2.5">
                  {goal.autoUpdate &&
                  (goal.status === "ACTIVE" || goal.status === "MISSED") ? null : (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setTrackingDialog({ kind: "value", goalId: goal.id })
                      }
                    >
                      <TrendingUpIcon />
                      {g.updateValue}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setTrackingDialog({ kind: "milestones", goalId: goal.id })
                    }
                  >
                    <FlagIcon />
                    {g.milestones}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEdit(goal)}
                  >
                    <PencilIcon />
                    {g.editGoal}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(goal);
                    }}
                  >
                    <Trash2Icon />
                    {g.deleteGoal}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {trackingDialog && trackedGoal ? (
        trackingDialog.kind === "value" ? (
          <GoalValueDialog
            key={trackedGoal.id}
            goal={trackedGoal}
            g={g}
            onClose={() => setTrackingDialog(null)}
          />
        ) : (
          <GoalMilestonesDialog
            key={trackedGoal.id}
            goal={trackedGoal}
            g={g}
            onClose={() => setTrackingDialog(null)}
          />
        )
      ) : null}

      <Dialog
        open={form.open}
        onOpenChange={(open) => {
          if (!open) closeForm();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{form.goal ? g.editGoal : g.addGoal}</DialogTitle>
            <DialogDescription>{g.manualProgressNote}</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="goal-title" className="text-xs font-medium">
                {g.titleLabel}
              </label>
              <Input
                id="goal-title"
                value={values.title}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
                placeholder={g.titlePlaceholder}
                aria-invalid={Boolean(fieldErrors.title)}
                maxLength={120}
                required
              />
              {fieldErrors.title ? (
                <p className="text-xs text-destructive">{fieldErrors.title}</p>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="goal-scope" className="text-xs font-medium">
                  {g.scope}
                </label>
                <select
                  id="goal-scope"
                  className={SELECT_CLASS}
                  value={values.platformSlug}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      platformSlug: event.target.value as FormValues["platformSlug"],
                    }))
                  }
                >
                  <option className={OPTION_CLASS} value="">
                    {g.globalScope}
                  </option>
                  {PLATFORM_SLUGS.map((slug) => (
                    <option className={OPTION_CLASS} key={slug} value={slug}>
                      {t.platforms.names[slug]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="goal-category" className="text-xs font-medium">
                  {g.category}
                </label>
                <select
                  id="goal-category"
                  className={SELECT_CLASS}
                  value={values.category}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      category: event.target.value as GoalCategory,
                    }))
                  }
                >
                  {GOAL_CATEGORIES.map((category) => (
                    <option className={OPTION_CLASS} key={category} value={category}>
                      {g.categories[category]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="goal-target" className="text-xs font-medium">
                  {g.targetValue}
                </label>
                <Input
                  id="goal-target"
                  type="number"
                  step="any"
                  min="0"
                  value={values.targetValue}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      targetValue: event.target.value,
                    }))
                  }
                  aria-invalid={Boolean(fieldErrors.targetValue)}
                  required
                />
                {fieldErrors.targetValue ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.targetValue}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="goal-current" className="text-xs font-medium">
                  {isFollowing ? g.currentAutomatic : g.currentValue}
                </label>
                <Input
                  id="goal-current"
                  type={isFollowing ? "text" : "number"}
                  step="any"
                  min="0"
                  value={isFollowing ? audienceTotal : values.currentValue}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      currentValue: event.target.value,
                    }))
                  }
                  aria-invalid={Boolean(fieldErrors.currentValue)}
                  disabled={isFollowing}
                  required
                />
                {fieldErrors.currentValue ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.currentValue}
                  </p>
                ) : null}
              </div>
            </div>

            {canAutoUpdate ? (
              <div className="flex flex-col gap-1">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    id="goal-auto"
                    type="checkbox"
                    checked={values.autoUpdate}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        autoUpdate: event.target.checked,
                      }))
                    }
                    className="size-4 accent-primary"
                  />
                  {g.autoUpdate}
                </label>
                <p className="text-xs leading-5 text-muted-foreground">
                  {g.autoUpdateNote}{" "}
                  {audienceTotal === null
                    ? g.autoUpdateNoCount
                    : g.autoUpdateNow.replace("{count}", audienceTotal)}
                </p>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="goal-start" className="text-xs font-medium">
                  {g.startDate}
                </label>
                <Input
                  id="goal-start"
                  type="date"
                  value={values.startDate}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      startDate: event.target.value,
                    }))
                  }
                  aria-invalid={Boolean(fieldErrors.startDate)}
                  required
                />
                {fieldErrors.startDate ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.startDate}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="goal-deadline" className="text-xs font-medium">
                  {g.deadline}
                </label>
                <Input
                  id="goal-deadline"
                  type="date"
                  value={values.deadline}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      deadline: event.target.value,
                    }))
                  }
                  aria-invalid={Boolean(fieldErrors.deadline)}
                  required
                />
                {fieldErrors.deadline ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.deadline}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="goal-status" className="text-xs font-medium">
                {g.status}
              </label>
              <select
                id="goal-status"
                className={SELECT_CLASS}
                value={values.status}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    status: event.target.value as SelectableStatus,
                  }))
                }
              >
                {GOAL_SELECTABLE_STATUSES.map((status) => (
                  <option className={OPTION_CLASS} key={status} value={status}>
                    {g.statuses[status]}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">{g.statusNote}</p>
            </div>

            {formError ? (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={closeForm}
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

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{g.deleteTitle}</DialogTitle>
            <DialogDescription>
              {g.deleteDescription}{" "}
              {deleteTarget ? (
                <span className="font-medium text-foreground">
                  {deleteTarget.title}
                </span>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          {deleteError ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{deleteError}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
            >
              {g.cancel}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? g.deleting : g.confirmDelete}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
